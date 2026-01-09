// Sequential AI-Powered LLM Agent using Azure OpenAI GPT-4o
// Predicts sequences of tools to achieve complex multi-step tasks

class SequentialAILLMAgent {
    constructor(options = {}) {
        // Azure OpenAI Configuration
        this.azureOpenAIConfig = {
            apiKey: options.apiKey || process.env.AZURE_OPENAI_API_KEY,
            endpoint: options.endpoint || 'https://dev-eu2-su1-openai.openai.azure.com/',
            deploymentName: options.deploymentName || 'gpt-4o',
            apiVersion: options.apiVersion || '2024-12-01-preview'
        };
        
        // Available tools for the browser agent
        this.availableTools = [
            {
                name: 'search',
                description: 'Search for information on the web using Google',
                parameters: {
                    type: 'object',
                    properties: {
                        query: {
                            type: 'string',
                            description: 'The search query to look for'
                        }
                    },
                    required: ['query']
                },
                examples: ['search for latest news', 'google python tutorials', 'find weather forecast']
            },
            {
                name: 'navigate',
                description: 'Navigate to a specific website or URL',
                parameters: {
                    type: 'object',
                    properties: {
                        url: {
                            type: 'string',
                            description: 'The URL or domain to navigate to'
                        }
                    },
                    required: ['url']
                },
                examples: ['go to github.com', 'visit youtube.com', 'open reddit.com']
            },
            {
                name: 'click',
                description: 'Click on an element on the current web page',
                parameters: {
                    type: 'object',
                    properties: {
                        target: {
                            type: 'string',
                            description: 'Description of the element to click (e.g., button text, link text, element type)'
                        }
                    },
                    required: ['target']
                },
                examples: ['click login button', 'click submit', 'click on search']
            },
            {
                name: 'fill',
                description: 'Fill a form field with specified text',
                parameters: {
                    type: 'object',
                    properties: {
                        value: {
                            type: 'string',
                            description: 'The text to enter in the field'
                        },
                        field: {
                            type: 'string',
                            description: 'Description of the field to fill (e.g., email, password, search box)'
                        }
                    },
                    required: ['value', 'field']
                },
                examples: ['fill "john@email.com" in email', 'type "password123" in password field']
            },
            {
                name: 'scroll',
                description: 'Scroll the web page in a specified direction',
                parameters: {
                    type: 'object',
                    properties: {
                        direction: {
                            type: 'string',
                            enum: ['down', 'up', 'left', 'right'],
                            description: 'Direction to scroll'
                        }
                    },
                    required: ['direction']
                },
                examples: ['scroll down', 'scroll to bottom', 'scroll up']
            },
            {
                name: 'submit',
                description: 'Submit the current form on the page',
                parameters: {
                    type: 'object',
                    properties: {},
                    required: []
                },
                examples: ['submit form', 'submit', 'send form']
            },
            {
                name: 'extract',
                description: 'Extract and return text content from the current page',
                parameters: {
                    type: 'object',
                    properties: {},
                    required: []
                },
                examples: ['get page text', 'extract content', 'read page']
            },
            {
                name: 'refresh',
                description: 'Refresh/reload the current page',
                parameters: {
                    type: 'object',
                    properties: {},
                    required: []
                },
                examples: ['refresh page', 'reload', 'refresh']
            },
            {
                name: 'wait',
                description: 'Wait for a specified duration before continuing',
                parameters: {
                    type: 'object',
                    properties: {
                        duration: {
                            type: 'number',
                            description: 'Duration to wait in milliseconds'
                        }
                    },
                    required: ['duration']
                },
                examples: ['wait 2 seconds', 'pause for 1000ms']
            }
        ];
        
        // System prompt for sequential tool prediction
        this.sequentialSystemPrompt = `You are a browser automation agent that converts natural language commands into sequences of structured browser actions.

Available Tools:
${this.availableTools.map(tool => `- ${tool.name}: ${tool.description}`).join('\n')}

Your task is to analyze user commands and determine if they require:
1. Single action: Just one tool call
2. Multiple actions: A sequence of tool calls to complete the task

For SINGLE actions, respond with:
{
    "type": "single",
    "action": {
        "tool": "tool_name",
        "parameters": {"param1": "value1"},
        "confidence": 0.95,
        "reasoning": "Brief explanation"
    }
}

For SEQUENTIAL actions, respond with:
{
    "type": "sequence",
    "actions": [
        {
            "tool": "tool_name1",
            "parameters": {"param1": "value1"},
            "confidence": 0.95,
            "reasoning": "Step 1: explanation",
            "waitAfter": 2000
        },
        {
            "tool": "tool_name2", 
            "parameters": {"param1": "value1"},
            "confidence": 0.90,
            "reasoning": "Step 2: explanation"
        }
    ],
    "totalConfidence": 0.92,
    "sequenceReasoning": "Overall explanation of the sequence"
}

Rules:
- Always return valid JSON
- Confidence should be between 0.0 and 1.0
- Use "wait" tool between actions if pages need time to load
- For navigation followed by interaction, add wait time
- Extract specific values like search terms, URLs, form data
- Be precise with element targeting

Examples:

User: "search for python tutorials"
Response: {"type": "single", "action": {"tool": "search", "parameters": {"query": "python tutorials"}, "confidence": 0.95, "reasoning": "Simple search query"}}

User: "go to linkedin.com and search for MLE roles"
Response: {
    "type": "sequence",
    "actions": [
        {"tool": "navigate", "parameters": {"url": "https://linkedin.com"}, "confidence": 0.98, "reasoning": "Step 1: Navigate to LinkedIn", "waitAfter": 3000},
        {"tool": "click", "parameters": {"target": "search"}, "confidence": 0.85, "reasoning": "Step 2: Click search field/button"},
        {"tool": "fill", "parameters": {"value": "MLE roles", "field": "search"}, "confidence": 0.90, "reasoning": "Step 3: Enter search term"},
        {"tool": "submit", "parameters": {}, "confidence": 0.88, "reasoning": "Step 4: Submit search"}
    ],
    "totalConfidence": 0.90,
    "sequenceReasoning": "Multi-step task: navigate to LinkedIn then search for MLE roles"
}

User: "go to doordash.com and add biryani to my cart"
Response: {
    "type": "sequence", 
    "actions": [
        {"tool": "navigate", "parameters": {"url": "https://doordash.com"}, "confidence": 0.98, "reasoning": "Step 1: Go to DoorDash", "waitAfter": 3000},
        {"tool": "click", "parameters": {"target": "search"}, "confidence": 0.85, "reasoning": "Step 2: Click search"},
        {"tool": "fill", "parameters": {"value": "biryani", "field": "search"}, "confidence": 0.90, "reasoning": "Step 3: Search for biryani"},
        {"tool": "click", "parameters": {"target": "search button"}, "confidence": 0.87, "reasoning": "Step 4: Submit search"},
        {"tool": "wait", "parameters": {"duration": 2000}, "confidence": 0.95, "reasoning": "Step 5: Wait for results"},
        {"tool": "click", "parameters": {"target": "add to cart"}, "confidence": 0.80, "reasoning": "Step 6: Add first result to cart"}
    ],
    "totalConfidence": 0.87,
    "sequenceReasoning": "Multi-step task: navigate to DoorDash, search for biryani, and add to cart"
}`;
    }

    // Main method to infer action(s) using Azure OpenAI
    async inferAction(userQuery) {
        // Validate configuration
        if (!this.azureOpenAIConfig.apiKey || !this.azureOpenAIConfig.endpoint) {
            throw new Error('Azure OpenAI not configured. Please configure API key and endpoint.');
        }

        try {
            const aiResponse = await this.callAzureOpenAI(userQuery);
            return this.parseAIResponse(aiResponse, userQuery);
        } catch (error) {
            console.error('Azure OpenAI call failed:', error);
            throw new Error(`Azure OpenAI API call failed: ${error.message}`);
        }
    }

    // Call Azure OpenAI GPT-4o API
    async callAzureOpenAI(userQuery) {
        const url = `${this.azureOpenAIConfig.endpoint}/openai/deployments/${this.azureOpenAIConfig.deploymentName}/chat/completions?api-version=${this.azureOpenAIConfig.apiVersion}`;
        
        const requestBody = {
            messages: [
                {
                    role: 'system',
                    content: this.sequentialSystemPrompt
                },
                {
                    role: 'user',
                    content: userQuery
                }
            ],
            max_tokens: 1000, // Increased for sequences
            temperature: 0.1, // Low temperature for consistent responses
            top_p: 0.95,
            frequency_penalty: 0,
            presence_penalty: 0
        };

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'api-key': this.azureOpenAIConfig.apiKey
            },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Azure OpenAI API error: ${response.status} - ${errorText}`);
        }

        const data = await response.json();
        
        if (!data.choices || data.choices.length === 0) {
            throw new Error('No response from Azure OpenAI');
        }

        return data.choices[0].message.content;
    }

    // Parse AI response and validate format
    parseAIResponse(aiResponse, originalQuery) {
        try {
            // Clean the response (remove any markdown formatting)
            let cleanResponse = aiResponse.trim();
            if (cleanResponse.startsWith('```json')) {
                cleanResponse = cleanResponse.replace(/```json\n?/, '').replace(/```$/, '');
            } else if (cleanResponse.startsWith('```')) {
                cleanResponse = cleanResponse.replace(/```\n?/, '').replace(/```$/, '');
            }

            const parsed = JSON.parse(cleanResponse);
            
            // Validate response type
            if (!parsed.type || (parsed.type !== 'single' && parsed.type !== 'sequence')) {
                throw new Error('Invalid response type from AI');
            }

            if (parsed.type === 'single') {
                return this.validateSingleAction(parsed);
            } else {
                return this.validateSequentialActions(parsed);
            }
            
        } catch (error) {
            console.error('Failed to parse AI response:', error);
            console.log('AI Response was:', aiResponse);
            
            // Fallback to single search action
            return {
                type: 'single',
                action: {
                    tool: 'search',
                    parameters: { query: originalQuery },
                    confidence: 0.5,
                    reasoning: 'Fallback due to parsing error',
                    timestamp: Date.now(),
                    source: 'azure_openai_fallback'
                }
            };
        }
    }

    // Validate single action response
    validateSingleAction(parsed) {
        if (!parsed.action || !parsed.action.tool || !parsed.action.parameters) {
            throw new Error('Invalid single action format');
        }

        // Validate tool exists
        if (!this.availableTools.find(t => t.name === parsed.action.tool)) {
            throw new Error(`Unknown tool: ${parsed.action.tool}`);
        }

        // Ensure confidence is in valid range
        parsed.action.confidence = Math.max(0, Math.min(1, parsed.action.confidence || 0.5));

        // Add metadata
        parsed.action.timestamp = Date.now();
        parsed.action.source = 'azure_openai';

        return parsed;
    }

    // Validate sequential actions response
    validateSequentialActions(parsed) {
        if (!parsed.actions || !Array.isArray(parsed.actions) || parsed.actions.length === 0) {
            throw new Error('Invalid sequence actions format');
        }

        // Validate each action in sequence
        for (let i = 0; i < parsed.actions.length; i++) {
            const action = parsed.actions[i];
            
            if (!action.tool || !action.parameters) {
                throw new Error(`Invalid action format at step ${i + 1}`);
            }

            // Validate tool exists
            if (!this.availableTools.find(t => t.name === action.tool)) {
                throw new Error(`Unknown tool at step ${i + 1}: ${action.tool}`);
            }

            // Ensure confidence is in valid range
            action.confidence = Math.max(0, Math.min(1, action.confidence || 0.5));

            // Add metadata
            action.timestamp = Date.now();
            action.source = 'azure_openai';
            action.stepNumber = i + 1;
        }

        // Ensure total confidence is in valid range
        parsed.totalConfidence = Math.max(0, Math.min(1, parsed.totalConfidence || 0.5));

        return parsed;
    }

    // Convert inference result to command format for backward compatibility
    formatCommand(inference) {
        if (inference.type === 'single') {
            return this.formatSingleCommand(inference.action);
        } else {
            return inference.actions.map(action => this.formatSingleCommand(action));
        }
    }

    formatSingleCommand(action) {
        const { tool, parameters } = action;
        
        switch (tool) {
            case 'search':
                return `search for ${parameters.query || 'unknown'}`;
            case 'navigate':
                return `go to ${parameters.url || 'unknown'}`;
            case 'click':
                return `click ${parameters.target || 'unknown'}`;
            case 'fill':
                return `fill "${parameters.value || ''}" in ${parameters.field || 'unknown'}`;
            case 'scroll':
                return `scroll ${parameters.direction || 'down'}`;
            case 'submit':
                return 'submit';
            case 'extract':
                return 'get text';
            case 'refresh':
                return 'refresh';
            case 'wait':
                return `wait ${parameters.duration || 1000}ms`;
            default:
                return `search for ${parameters.query || 'unknown'}`;
        }
    }

    // Get intelligent suggestions using AI
    async getSuggestions(partialQuery) {
        if (!partialQuery || partialQuery.length < 2) {
            return this.getCommonSuggestions();
        }

        if (!this.azureOpenAIConfig.apiKey || !this.azureOpenAIConfig.endpoint) {
            throw new Error('Azure OpenAI not configured. Please configure API key and endpoint.');
        }

        try {
            return await this.getAISuggestions(partialQuery);
        } catch (error) {
            console.error('AI suggestions failed:', error);
            throw new Error(`AI suggestions failed: ${error.message}`);
        }
    }

    // Get AI-powered suggestions including multi-step commands
    async getAISuggestions(partialQuery) {
        const suggestionPrompt = `Given the partial user input "${partialQuery}", suggest 4 complete browser automation commands they might want to execute.

Mix of single-step and multi-step commands. Include both simple actions and complex sequences.

Single-step examples: "search for python tutorials", "go to github.com", "click login button"
Multi-step examples: "go to linkedin.com and search for jobs", "visit amazon.com and search for laptops", "go to doordash.com and order food"

Respond with a JSON array of 4 strings:
["command1", "command2", "command3", "command4"]

User input: "${partialQuery}"`;

        const url = `${this.azureOpenAIConfig.endpoint}/openai/deployments/${this.azureOpenAIConfig.deploymentName}/chat/completions?api-version=${this.azureOpenAIConfig.apiVersion}`;
        
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'api-key': this.azureOpenAIConfig.apiKey
            },
            body: JSON.stringify({
                messages: [{ role: 'user', content: suggestionPrompt }],
                max_tokens: 200,
                temperature: 0.7
            })
        });

        if (!response.ok) {
            throw new Error(`Suggestions API error: ${response.status}`);
        }

        const data = await response.json();
        const content = data.choices[0].message.content;
        
        // Parse JSON response
        let suggestions;
        try {
            suggestions = JSON.parse(content.replace(/```json\n?/, '').replace(/```$/, ''));
        } catch (e) {
            // If JSON parsing fails, extract strings manually
            const matches = content.match(/"([^"]+)"/g);
            suggestions = matches ? matches.map(m => m.slice(1, -1)).slice(0, 4) : [];
        }

        if (!Array.isArray(suggestions) || suggestions.length === 0) {
            throw new Error('Failed to generate AI suggestions');
        }
        return suggestions.slice(0, 4);
    }

    getCommonSuggestions() {
        return [
            'search for latest news',
            'go to github.com', 
            'go to linkedin.com and search for jobs',
            'visit amazon.com and search for laptops'
        ];
    }

    // Configuration methods
    updateConfig(newConfig) {
        this.azureOpenAIConfig = { ...this.azureOpenAIConfig, ...newConfig };
    }

    isConfigured() {
        return !!(this.azureOpenAIConfig.apiKey && this.azureOpenAIConfig.endpoint);
    }

    getConfigStatus() {
        return {
            hasApiKey: !!this.azureOpenAIConfig.apiKey,
            hasEndpoint: !!this.azureOpenAIConfig.endpoint,
            deploymentName: this.azureOpenAIConfig.deploymentName,
            isFullyConfigured: this.isConfigured()
        };
    }

    // Test the AI connection
    async testConnection() {
        if (!this.isConfigured()) {
            return { success: false, error: 'API key or endpoint not configured' };
        }

        try {
            const testResponse = await this.callAzureOpenAI('test connection');
            return { success: true, response: testResponse };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
}

// Export for use in browser extension
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SequentialAILLMAgent;
}