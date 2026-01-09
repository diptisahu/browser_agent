// AI-Powered LLM Agent using Azure OpenAI GPT-4o
// Replaces pattern matching with actual AI inference

class AILLMAgent {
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
            }
        ];
        
        // System prompt for GPT-4o
        this.systemPrompt = `You are a browser automation agent that converts natural language commands into structured browser actions.

Available Tools:
${this.availableTools.map(tool => `- ${tool.name}: ${tool.description}`).join('\n')}

Your task is to analyze user commands and determine:
1. Which tool to use
2. What parameters to extract
3. How confident you are in your inference

You must respond with a JSON object in this exact format:
{
    "tool": "tool_name",
    "parameters": {"param1": "value1", "param2": "value2"},
    "confidence": 0.95,
    "reasoning": "Brief explanation of why you chose this tool and parameters"
}

Rules:
- Always return valid JSON
- Confidence should be between 0.0 and 1.0
- If unclear, default to "search" tool with the entire query as the search term
- Extract URLs from navigation commands and normalize them (add https:// if missing)
- For fill commands, identify both the value to enter and the field to fill
- For click commands, identify the specific element to click
- Be precise with parameter extraction

Examples:
User: "search for python tutorials"
Response: {"tool": "search", "parameters": {"query": "python tutorials"}, "confidence": 0.95, "reasoning": "Clear search intent with specific query"}

User: "go to github.com"
Response: {"tool": "navigate", "parameters": {"url": "https://github.com"}, "confidence": 0.98, "reasoning": "Clear navigation command to specific domain"}

User: "click the login button"
Response: {"tool": "click", "parameters": {"target": "login button"}, "confidence": 0.90, "reasoning": "Clear click action on login button"}`;
    }

    // Main method to infer action using Azure OpenAI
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
                    content: this.systemPrompt
                },
                {
                    role: 'user',
                    content: userQuery
                }
            ],
            max_tokens: 500,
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
            
            // Validate required fields
            if (!parsed.tool || !parsed.parameters || typeof parsed.confidence !== 'number') {
                throw new Error('Invalid response format from AI');
            }

            // Validate tool exists
            if (!this.availableTools.find(t => t.name === parsed.tool)) {
                throw new Error(`Unknown tool: ${parsed.tool}`);
            }

            // Ensure confidence is in valid range
            parsed.confidence = Math.max(0, Math.min(1, parsed.confidence));

            // Add timestamp and source
            parsed.timestamp = Date.now();
            parsed.source = 'azure_openai';

            return parsed;
            
        } catch (error) {
            console.error('Failed to parse AI response:', error);
            console.log('AI Response was:', aiResponse);
            
            throw new Error(`Failed to parse AI response: ${error.message}. Response was: ${aiResponse}`);
        }
    }


    // Normalize URL helper
    normalizeUrl(url) {
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            return 'https://' + url;
        }
        return url;
    }

    // Convert inference result to command format for backward compatibility
    formatCommand(inference) {
        const { tool, parameters } = inference;
        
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
            default:
                return `search for ${parameters.query || 'unknown'}`;
        }
    }

    // Get intelligent suggestions using AI
    async getSuggestions(partialQuery) {
        if (!partialQuery || partialQuery.length < 2) {
            return this.getCommonSuggestions();
        }

        // If AI is configured, try to get intelligent suggestions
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

    // Get AI-powered suggestions
    async getAISuggestions(partialQuery) {
        const suggestionPrompt = `Given the partial user input "${partialQuery}", suggest 4 complete browser automation commands they might want to execute.

Available actions: search, navigate to websites, click elements, fill forms, scroll, submit forms, extract text, refresh page.

Respond with a JSON array of 4 strings, each being a complete natural language command. Examples:
["search for latest news", "go to github.com", "click login button", "scroll down"]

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
            'click login button',
            'scroll down'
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
    module.exports = AILLMAgent;
}