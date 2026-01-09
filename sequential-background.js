// Enhanced Background service worker for Sequential Browser Agent Extension
// Import Sequential AI-powered LLM Agent for multi-step action inference
importScripts('sequential-llm-agent.js');

class SequentialBrowserAgent {
    constructor() {
        this.commandHistory = [];
        this.executionQueue = [];
        this.isExecutingSequence = false;
        
        // Initialize Sequential AI LLM Agent (API key will be configured later)
        this.llmAgent = new SequentialAILLMAgent();
        this.setupMessageHandlers();
        this.setupCommandHandler();
        this.loadConfiguration();
    }

    // Load Azure OpenAI configuration from storage
    async loadConfiguration() {
        try {
            const result = await chrome.storage.sync.get(['azureOpenAIConfig']);
            if (result.azureOpenAIConfig) {
                this.llmAgent.updateConfig(result.azureOpenAIConfig);
                console.log('Azure OpenAI configuration loaded');
            }
        } catch (error) {
            console.log('No Azure OpenAI configuration found, using fallback mode');
        }
    }

    // Save Azure OpenAI configuration to storage
    async saveConfiguration(config) {
        try {
            await chrome.storage.sync.set({ azureOpenAIConfig: config });
            this.llmAgent.updateConfig(config);
            console.log('Azure OpenAI configuration saved');
            return { success: true };
        } catch (error) {
            console.error('Failed to save configuration:', error);
            return { success: false, error: error.message };
        }
    }

    setupMessageHandlers() {
        // Handle messages from popup and content scripts
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
            return true; // Keep the message channel open for async responses
        });
    }

    setupCommandHandler() {
        // Handle keyboard shortcuts
        chrome.commands.onCommand.addListener((command) => {
            if (command === 'open-agent') {
                chrome.action.openPopup();
            }
        });
    }

    async handleMessage(message, sender, sendResponse) {
        try {
            switch (message.action) {
                case 'executeCommand':
                    const result = await this.executeCommand(message.command);
                    sendResponse({ success: true, result });
                    break;
                
                case 'getSuggestions':
                    const suggestions = await this.llmAgent.getSuggestions(message.query);
                    sendResponse({ success: true, suggestions });
                    break;
                
                case 'getHistory':
                    sendResponse({ success: true, history: this.commandHistory });
                    break;
                
                case 'clearHistory':
                    this.commandHistory = [];
                    sendResponse({ success: true });
                    break;
                
                case 'configureAI':
                    const configResult = await this.saveConfiguration(message.config);
                    sendResponse(configResult);
                    break;
                
                case 'getAIConfig':
                    const configStatus = this.llmAgent.getConfigStatus();
                    sendResponse({ success: true, config: configStatus });
                    break;
                
                case 'testAIConnection':
                    const testResult = await this.llmAgent.testConnection();
                    sendResponse({ success: true, result: testResult });
                    break;
                
                case 'stopSequence':
                    await this.stopCurrentSequence();
                    sendResponse({ success: true, message: 'Sequence stopped' });
                    break;
                
                default:
                    sendResponse({ success: false, error: 'Unknown action' });
            }
        } catch (error) {
            console.error('Error handling message:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    async executeCommand(command) {
        // Add to history
        const historyItem = {
            command: command,
            timestamp: Date.now(),
            status: 'executing',
            type: 'unknown'
        };
        this.commandHistory.unshift(historyItem);

        try {
            // Use LLM agent to infer the action(s)
            const inference = await this.llmAgent.inferAction(command);
            
            // Log inference for debugging
            console.log('LLM Agent Inference:', inference);
            
            let result;

            if (inference.type === 'single') {
                // Execute single action
                historyItem.type = 'single';
                result = await this.executeSingleAction(inference.action);
                
                // Add inference info to result
                result.inference = {
                    type: 'single',
                    tool: inference.action.tool,
                    confidence: inference.action.confidence,
                    reasoning: inference.action.reasoning
                };
                
                // Update history with success
                historyItem.status = 'success';
                historyItem.result = result.message;
                
            } else {
                // Execute sequence of actions
                historyItem.type = 'sequence';
                historyItem.totalSteps = inference.actions.length;
                result = await this.executeSequence(inference.actions, historyItem);
                
                // Add inference info to result
                result.inference = {
                    type: 'sequence',
                    totalSteps: inference.actions.length,
                    totalConfidence: inference.totalConfidence,
                    sequenceReasoning: inference.sequenceReasoning
                };
            }
            
            return result;

        } catch (error) {
            // Update history with error
            historyItem.status = 'error';
            historyItem.result = error.message;
            
            throw error;
        }
    }

    async executeSingleAction(action) {
        return await this.executeSingleActionWithContext(action, null);
    }

    async executeSingleActionWithContext(action, tabId = null) {
        switch (action.tool) {
            case 'search':
                return await this.handleSearchCommand(action.parameters.query);
                
            case 'navigate':
                return await this.handleNavigationCommand(action.parameters.url);
                
            case 'click':
            case 'fill':
            case 'scroll':
            case 'submit':
            case 'extract':
            case 'refresh':
                const formattedCommand = this.llmAgent.formatSingleCommand(action);
                return await this.handlePageActionCommand(formattedCommand, tabId);
                
            case 'wait':
                await this.wait(action.parameters.duration || 1000);
                return {
                    message: `Waited ${action.parameters.duration || 1000}ms`,
                    tool: 'wait'
                };
                
            default:
                // Fallback to search
                return await this.handleSearchCommand(action.parameters.query || 'unknown');
        }
    }

    async executeSequence(actions, historyItem) {
        this.isExecutingSequence = true;
        const results = [];
        let currentStep = 0;
        let currentTabId = null;

        try {
            // Create a sequence tracking object
            const sequenceId = Date.now().toString();
            
            // Update history to show sequence started
            historyItem.status = 'executing_sequence';
            historyItem.sequenceId = sequenceId;
            historyItem.currentStep = 0;
            historyItem.results = [];

            for (const action of actions) {
                if (!this.isExecutingSequence) {
                    throw new Error('Sequence execution stopped by user');
                }

                currentStep++;
                console.log(`Executing step ${currentStep}/${actions.length}:`, action);

                // Update history with current step
                historyItem.currentStep = currentStep;

                try {
                    // Execute the action with current tab context
                    const stepResult = await this.executeSingleActionWithContext(action, currentTabId);
                    
                    // Update current tab ID for next steps
                    if (stepResult.tabId) {
                        currentTabId = stepResult.tabId;
                    }
                    
                    // Add step information
                    stepResult.stepNumber = currentStep;
                    stepResult.stepReasoning = action.reasoning;
                    stepResult.stepConfidence = action.confidence;
                    
                    results.push(stepResult);
                    historyItem.results.push({
                        step: currentStep,
                        tool: action.tool,
                        result: stepResult.message,
                        status: 'success'
                    });

                    // Wait if specified
                    if (action.waitAfter && action.waitAfter > 0) {
                        console.log(`Waiting ${action.waitAfter}ms after step ${currentStep}`);
                        await this.wait(action.waitAfter);
                    }

                    // Small delay between actions for stability
                    await this.wait(500);

                } catch (stepError) {
                    console.error(`Error in step ${currentStep}:`, stepError);
                    
                    // Record step error but continue sequence
                    results.push({
                        stepNumber: currentStep,
                        tool: action.tool,
                        error: stepError.message,
                        stepReasoning: action.reasoning
                    });
                    
                    historyItem.results.push({
                        step: currentStep,
                        tool: action.tool,
                        result: stepError.message,
                        status: 'error'
                    });

                    // For critical errors (navigation, etc.), stop sequence
                    if (['navigate', 'search'].includes(action.tool)) {
                        throw new Error(`Critical step ${currentStep} failed: ${stepError.message}`);
                    }
                    
                    // For non-critical errors, continue with next step
                    console.log(`Non-critical error in step ${currentStep}, continuing...`);
                }
            }

            // Mark sequence as completed
            this.isExecutingSequence = false;
            historyItem.status = 'success';
            historyItem.result = `Sequence completed: ${currentStep}/${actions.length} steps executed`;

            return {
                message: `Successfully executed sequence of ${actions.length} actions`,
                sequenceResults: results,
                totalSteps: actions.length,
                completedSteps: currentStep,
                sequenceId: sequenceId
            };

        } catch (error) {
            this.isExecutingSequence = false;
            historyItem.status = 'error';
            historyItem.result = `Sequence failed at step ${currentStep}: ${error.message}`;
            
            throw new Error(`Sequence execution failed at step ${currentStep}: ${error.message}`);
        }
    }

    async stopCurrentSequence() {
        if (this.isExecutingSequence) {
            this.isExecutingSequence = false;
            console.log('Sequence execution stopped by user');
            return true;
        }
        return false;
    }

    // Utility method to wait/pause
    async wait(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Legacy methods kept for backward compatibility
    async handleSearchCommand(query) {
        // If query looks like a command, extract the search terms
        if (typeof query === 'string' && query.includes('search')) {
            const searchPrefixes = ['search for', 'google', 'find', 'look up', 'search'];
            for (const prefix of searchPrefixes) {
                if (query.toLowerCase().startsWith(prefix)) {
                    query = query.substring(prefix.length).trim();
                    break;
                }
            }
        }

        // Create Google search URL
        const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
        
        // Open new tab or use current tab
        const tab = await this.getOrCreateTab(searchUrl);
        
        // Wait for page to load
        await this.waitForTabToLoad(tab.id);
        
        return {
            message: `Searched Google for: "${query}"`,
            url: searchUrl,
            tabId: tab.id,
            tool: 'search'
        };
    }

    async handleNavigationCommand(url) {
        // If url looks like a command, extract the actual URL
        if (typeof url === 'string' && !url.startsWith('http')) {
            const navPrefixes = ['go to', 'navigate to', 'visit', 'open'];
            for (const prefix of navPrefixes) {
                if (url.toLowerCase().startsWith(prefix)) {
                    url = url.substring(prefix.length).trim();
                    break;
                }
            }
        }

        // Add protocol if missing
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            url = 'https://' + url;
        }

        // Navigate to URL
        const tab = await this.getOrCreateTab(url);
        await this.waitForTabToLoad(tab.id);

        return {
            message: `Navigated to: ${url}`,
            url: url,
            tabId: tab.id,
            tool: 'navigate'
        };
    }

    async handlePageActionCommand(command, preferredTabId = null) {
        // Use preferred tab ID or get current active tab
        let activeTab = null;
        
        if (preferredTabId) {
            try {
                activeTab = await chrome.tabs.get(preferredTabId);
                console.log(`Using preferred tab ${preferredTabId}:`, activeTab.url);
            } catch (error) {
                console.log(`Preferred tab ${preferredTabId} not found, getting current active tab`);
            }
        }
        
        if (!activeTab) {
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            activeTab = tabs[0];
        }
        
        if (!activeTab) {
            throw new Error('No active tab found');
        }

        // Ensure content script is injected
        try {
            await chrome.scripting.executeScript({
                target: { tabId: activeTab.id },
                files: ['content.js']
            });
        } catch (error) {
            console.log('Content script injection result:', error.message);
        }

        // Send command to content script with retry
        let result;
        const maxRetries = 3;
        for (let retry = 0; retry < maxRetries; retry++) {
            try {
                result = await chrome.tabs.sendMessage(activeTab.id, {
                    action: 'performPageAction',
                    command: command
                });
                break;
            } catch (error) {
                if (retry === maxRetries - 1) {
                    throw new Error(`Failed to communicate with content script after ${maxRetries} attempts: ${error.message}`);
                }
                console.log(`Retry ${retry + 1} for tab ${activeTab.id}:`, error.message);
                await this.wait(1000); // Wait 1 second before retry
            }
        }

        return {
            message: result.message || `Performed action: ${command}`,
            tabId: activeTab.id,
            tool: this.extractToolFromCommand(command)
        };
    }

    extractToolFromCommand(command) {
        if (command.startsWith('click')) return 'click';
        if (command.startsWith('fill')) return 'fill';
        if (command.startsWith('scroll')) return 'scroll';
        if (command.startsWith('submit')) return 'submit';
        if (command.startsWith('get text')) return 'extract';
        if (command.startsWith('refresh')) return 'refresh';
        return 'unknown';
    }

    async getOrCreateTab(url) {
        // Try to find existing tab with similar URL  
        const tabs = await chrome.tabs.query({ currentWindow: true });
        
        // For Google search, reuse existing Google tabs
        if (url.includes('google.com/search')) {
            const existingTab = tabs.find(tab => 
                tab.url && tab.url.includes('google.com/search')
            );
            if (existingTab) {
                await chrome.tabs.update(existingTab.id, { url: url, active: true });
                return existingTab;
            }
        }
        
        // For other URLs, check for exact match or domain match
        const targetDomain = this.extractDomain(url);
        const existingTab = tabs.find(tab => 
            tab.url && (tab.url === url || this.extractDomain(tab.url) === targetDomain)
        );

        if (existingTab) {
            await chrome.tabs.update(existingTab.id, { url: url, active: true });
            return existingTab;
        } else {
            // Create new tab
            return await chrome.tabs.create({ url: url, active: true });
        }
    }

    extractDomain(url) {
        try {
            return new URL(url).hostname;
        } catch {
            return null;
        }
    }

    async waitForTabToLoad(tabId, timeout = 15000) {
        return new Promise((resolve, reject) => {
            const timeoutId = setTimeout(() => {
                chrome.tabs.onUpdated.removeListener(listener);
                resolve(); // Don't reject, just resolve on timeout
            }, timeout);

            const listener = (updatedTabId, changeInfo) => {
                if (updatedTabId === tabId && changeInfo.status === 'complete') {
                    clearTimeout(timeoutId);
                    chrome.tabs.onUpdated.removeListener(listener);
                    resolve();
                }
            };

            chrome.tabs.onUpdated.addListener(listener);
        });
    }

    // Utility method to get current tab info
    async getCurrentTab() {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        return tab;
    }
}

// Initialize the sequential browser agent
const browserAgent = new SequentialBrowserAgent();

// Handle extension installation
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        console.log('Sequential Browser Agent Extension installed');
    }
});