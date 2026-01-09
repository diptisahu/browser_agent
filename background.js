// Background service worker for Browser Agent Extension
// Import AI-powered LLM Agent for dynamic action inference
importScripts('ai-llm-agent.js');

class BrowserAgent {
    constructor() {
        this.commandHistory = [];
        // Initialize AI LLM Agent (API key will be configured later)
        this.llmAgent = new AILLMAgent();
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
            status: 'executing'
        };
        this.commandHistory.unshift(historyItem);

        try {
            // Use LLM agent to infer the action
            const inference = await this.llmAgent.inferAction(command);
            
            // Log inference for debugging
            console.log('LLM Agent Inference:', inference);
            
            let result;
            
            // Execute the inferred action
            switch (inference.tool) {
                case 'search':
                    result = await this.handleSearchCommand(inference.parameters.query || command);
                    break;
                    
                case 'navigate':
                    result = await this.handleNavigationCommand(inference.parameters.url || command);
                    break;
                    
                case 'click':
                case 'fill':
                case 'scroll':
                case 'submit':
                case 'extract':
                case 'refresh':
                    // Convert inference back to command format for page actions
                    const formattedCommand = this.llmAgent.formatCommand(inference);
                    result = await this.handlePageActionCommand(formattedCommand);
                    break;
                    
                default:
                    // Fallback to search
                    result = await this.handleSearchCommand(command);
            }

            // Add inference info to result
            result.inference = {
                tool: inference.tool,
                confidence: inference.confidence,
                reasoning: inference.reasoning
            };

            // Update history with success
            historyItem.status = 'success';
            historyItem.result = result.message;
            
            return result;

        } catch (error) {
            // Update history with error
            historyItem.status = 'error';
            historyItem.result = error.message;
            
            throw error;
        }
    }

    // Legacy methods kept for backward compatibility with handleSearchCommand and handleNavigationCommand
    // These now work with extracted parameters from LLM agent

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
        
        // Wait for page to load and perform any additional actions
        await this.waitForTabToLoad(tab.id);
        
        return {
            message: `Searched Google for: "${query}"`,
            url: searchUrl,
            tabId: tab.id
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
            tabId: tab.id
        };
    }

    async handlePageActionCommand(command) {
        // Get current active tab
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        if (!activeTab) {
            throw new Error('No active tab found');
        }

        // Send command to content script
        const result = await chrome.tabs.sendMessage(activeTab.id, {
            action: 'performPageAction',
            command: command
        });

        return {
            message: result.message || `Performed action: ${command}`,
            tabId: activeTab.id
        };
    }

    async getOrCreateTab(url) {
        // Try to find existing tab with similar URL
        const tabs = await chrome.tabs.query({ currentWindow: true });
        const existingTab = tabs.find(tab => 
            tab.url && (tab.url.includes('google.com/search') || tab.url === url)
        );

        if (existingTab && url.includes('google.com/search')) {
            // Update existing Google search tab
            await chrome.tabs.update(existingTab.id, { url: url, active: true });
            return existingTab;
        } else {
            // Create new tab
            return await chrome.tabs.create({ url: url, active: true });
        }
    }

    async waitForTabToLoad(tabId, timeout = 10000) {
        return new Promise((resolve, reject) => {
            const timeoutId = setTimeout(() => {
                chrome.tabs.onUpdated.removeListener(listener);
                reject(new Error('Tab load timeout'));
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

// Initialize the browser agent
const browserAgent = new BrowserAgent();

// Handle extension installation
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        console.log('Browser Agent Extension installed');
        
        // Extension installed successfully - popup will guide the user
    }
});