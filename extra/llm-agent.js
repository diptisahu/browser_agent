// LLM Agent for Dynamic Action Inference
// Converts natural language queries to structured tool commands

class LLMAgent {
    constructor() {
        this.tools = new Map([
            ['search', {
                description: 'Search for information on the web',
                parameters: ['query'],
                examples: ['search for latest news', 'google python tutorials', 'find weather forecast']
            }],
            ['navigate', {
                description: 'Navigate to a specific website or URL',
                parameters: ['url'],
                examples: ['go to github.com', 'visit youtube.com', 'open reddit.com']
            }],
            ['click', {
                description: 'Click on an element on the current page',
                parameters: ['target'],
                examples: ['click login button', 'click submit', 'click on search']
            }],
            ['fill', {
                description: 'Fill a form field with text',
                parameters: ['value', 'field'],
                examples: ['fill "john@email.com" in email', 'type "password123" in password field']
            }],
            ['scroll', {
                description: 'Scroll the page in a direction',
                parameters: ['direction'],
                examples: ['scroll down', 'scroll to bottom', 'scroll up']
            }],
            ['submit', {
                description: 'Submit a form',
                parameters: [],
                examples: ['submit form', 'submit', 'send form']
            }],
            ['extract', {
                description: 'Extract text content from the page',
                parameters: [],
                examples: ['get page text', 'extract content', 'read page']
            }],
            ['refresh', {
                description: 'Refresh the current page',
                parameters: [],
                examples: ['refresh page', 'reload', 'refresh']
            }]
        ]);
        
        this.intentPatterns = this.buildIntentPatterns();
    }

    // Build regex patterns for intent recognition
    buildIntentPatterns() {
        return {
            search: [
                /(?:search|google|find|look(?:\s+up)?|lookup)\s+(?:for\s+)?(.+)/i,
                /what\s+is\s+(.+)/i,
                /tell\s+me\s+about\s+(.+)/i
            ],
            navigate: [
                /(?:go\s+to|visit|open|navigate\s+to)\s+(.+)/i,
                /(https?:\/\/[^\s]+)/i,
                /(?:open|visit)\s+(.+?\.(?:com|org|net|edu|gov))/i
            ],
            click: [
                /click\s+(?:on\s+)?(?:the\s+)?(.+)/i,
                /press\s+(?:the\s+)?(.+)/i,
                /tap\s+(?:on\s+)?(.+)/i
            ],
            fill: [
                /(?:fill|type|enter)\s+[\"']([^\"']+)[\"']\s+(?:in|into)\s+(?:the\s+)?(.+)/i,
                /(?:fill|type|enter)\s+(.+?)\s+(?:in|into)\s+(?:the\s+)?(.+)/i,
                /input\s+[\"']([^\"']+)[\"']\s+(?:in|into)\s+(.+)/i
            ],
            scroll: [
                /scroll\s+(down|up|to\s+(?:top|bottom))/i,
                /(?:page\s+)?(down|up)/i
            ],
            submit: [
                /submit\s+(?:the\s+)?form/i,
                /send\s+form/i,
                /submit/i
            ],
            extract: [
                /(?:get|extract|read)\s+(?:page\s+)?(?:text|content)/i,
                /what\s+does\s+(?:this\s+)?page\s+say/i,
                /read\s+(?:this\s+)?page/i
            ],
            refresh: [
                /(?:refresh|reload)\s+(?:the\s+)?page/i,
                /refresh/i,
                /reload/i
            ]
        };
    }

    // Main method to infer action from user query
    async inferAction(userQuery) {
        const normalizedQuery = userQuery.toLowerCase().trim();
        
        // Try pattern-based inference first (fast)
        const patternResult = this.inferFromPatterns(normalizedQuery);
        if (patternResult.confidence > 0.8) {
            return patternResult;
        }
        
        // Fall back to context-based inference for complex queries
        const contextResult = await this.inferFromContext(userQuery, normalizedQuery);
        
        // Return the result with higher confidence
        return contextResult.confidence > patternResult.confidence ? contextResult : patternResult;
    }

    // Pattern-based inference using regex patterns
    inferFromPatterns(query) {
        let bestMatch = { tool: 'search', parameters: {}, confidence: 0 };
        
        for (const [toolName, patterns] of Object.entries(this.intentPatterns)) {
            for (const pattern of patterns) {
                const match = query.match(pattern);
                if (match) {
                    const confidence = this.calculatePatternConfidence(match, pattern, query);
                    
                    if (confidence > bestMatch.confidence) {
                        bestMatch = {
                            tool: toolName,
                            parameters: this.extractParameters(toolName, match),
                            confidence: confidence,
                            reasoning: `Matched pattern for ${toolName}: ${pattern.source}`
                        };
                    }
                }
            }
        }
        
        // Default to search if no strong pattern match
        if (bestMatch.confidence < 0.3) {
            bestMatch = {
                tool: 'search',
                parameters: { query: query },
                confidence: 0.5,
                reasoning: 'Default to search for unclear intent'
            };
        }
        
        return bestMatch;
    }

    // Context-based inference for complex queries
    async inferFromContext(originalQuery, normalizedQuery) {
        // Analyze query structure and keywords
        const contextAnalysis = this.analyzeQueryContext(normalizedQuery);
        
        // Score each tool based on context
        const toolScores = new Map();
        
        for (const [toolName, toolInfo] of this.tools) {
            const score = this.scoreToolForContext(toolName, toolInfo, contextAnalysis);
            toolScores.set(toolName, score);
        }
        
        // Find the best scoring tool
        const bestTool = Array.from(toolScores.entries())
            .sort((a, b) => b[1] - a[1])[0];
        
        const [toolName, score] = bestTool;
        const parameters = this.extractContextualParameters(toolName, originalQuery, contextAnalysis);
        
        return {
            tool: toolName,
            parameters: parameters,
            confidence: Math.min(score / 100, 0.95), // Normalize to 0-0.95
            reasoning: `Context analysis suggests ${toolName} (score: ${score})`
        };
    }

    // Analyze query context (keywords, structure, intent signals)
    analyzeQueryContext(query) {
        return {
            hasQuestionWords: /\b(?:what|where|when|why|how|who)\b/.test(query),
            hasActionWords: /\b(?:click|press|tap|fill|type|enter|scroll|go|visit|open|search|find)\b/.test(query),
            hasNavigationSignals: /\b(?:\.com|\.org|\.net|https?:\/\/|website|site|page)\b/.test(query),
            hasFormWords: /\b(?:form|field|input|button|submit|login|register|password|email)\b/.test(query),
            hasSearchIntent: /\b(?:search|find|look|google|information|about|learn)\b/.test(query),
            hasDirections: /\b(?:down|up|top|bottom|left|right)\b/.test(query),
            quotedText: query.match(/["']([^"']+)["']/g) || [],
            wordCount: query.split(/\s+/).length,
            startsWithAction: /^(?:click|go|search|find|fill|type|scroll|submit|refresh|open|visit)/.test(query)
        };
    }

    // Score a tool based on context analysis
    scoreToolForContext(toolName, toolInfo, context) {
        let score = 0;
        
        switch (toolName) {
            case 'search':
                if (context.hasQuestionWords) score += 40;
                if (context.hasSearchIntent) score += 30;
                if (!context.hasActionWords) score += 20;
                if (context.wordCount > 2) score += 10;
                break;
                
            case 'navigate':
                if (context.hasNavigationSignals) score += 50;
                if (context.startsWithAction && /^(?:go|open|visit)/.test(toolName)) score += 30;
                break;
                
            case 'click':
                if (context.hasActionWords && /click|press|tap/.test(context.hasActionWords)) score += 40;
                if (context.hasFormWords) score += 20;
                if (context.startsWithAction) score += 20;
                break;
                
            case 'fill':
                if (context.quotedText.length > 0) score += 40;
                if (context.hasFormWords) score += 30;
                if (/fill|type|enter/.test(context.hasActionWords)) score += 25;
                break;
                
            case 'scroll':
                if (context.hasDirections) score += 35;
                if (/scroll/.test(context.hasActionWords)) score += 30;
                break;
                
            case 'submit':
                if (/submit|send/.test(context.hasActionWords)) score += 40;
                if (context.hasFormWords) score += 20;
                break;
                
            case 'extract':
                if (/get|extract|read|text|content/.test(context.hasActionWords)) score += 35;
                if (context.hasQuestionWords) score += 15;
                break;
                
            case 'refresh':
                if (/refresh|reload/.test(context.hasActionWords)) score += 45;
                break;
        }
        
        return score;
    }

    // Calculate confidence for pattern matches
    calculatePatternConfidence(match, pattern, query) {
        let confidence = 0.7; // Base confidence for pattern match
        
        // Boost for exact matches
        if (match[0].length === query.length) confidence += 0.2;
        
        // Boost for capturing groups (parameters extracted)
        if (match.length > 1 && match[1]) confidence += 0.1;
        
        // Reduce for partial matches
        if (match[0].length < query.length * 0.7) confidence -= 0.2;
        
        return Math.max(0, Math.min(1, confidence));
    }

    // Extract parameters from pattern matches
    extractParameters(toolName, match) {
        const params = {};
        
        switch (toolName) {
            case 'search':
                if (match[1]) params.query = match[1].trim();
                break;
                
            case 'navigate':
                if (match[1]) params.url = this.normalizeUrl(match[1].trim());
                break;
                
            case 'click':
                if (match[1]) params.target = match[1].trim();
                break;
                
            case 'fill':
                if (match[1] && match[2]) {
                    params.value = match[1].trim();
                    params.field = match[2].trim();
                }
                break;
                
            case 'scroll':
                if (match[1]) params.direction = match[1].trim();
                break;
        }
        
        return params;
    }

    // Extract parameters using contextual analysis
    extractContextualParameters(toolName, query, context) {
        const params = {};
        
        switch (toolName) {
            case 'search':
                params.query = this.cleanSearchQuery(query);
                break;
                
            case 'navigate':
                const url = this.extractUrl(query);
                if (url) params.url = url;
                break;
                
            case 'click':
                const clickTarget = this.extractClickTarget(query);
                if (clickTarget) params.target = clickTarget;
                break;
                
            case 'fill':
                const fillData = this.extractFillData(query, context);
                if (fillData.value && fillData.field) {
                    params.value = fillData.value;
                    params.field = fillData.field;
                }
                break;
                
            case 'scroll':
                params.direction = this.extractScrollDirection(query);
                break;
        }
        
        return params;
    }

    // Utility methods for parameter extraction
    cleanSearchQuery(query) {
        return query
            .replace(/^(?:search|google|find|look(?:\s+up)?|lookup)\s+(?:for\s+)?/i, '')
            .replace(/^(?:what\s+is\s+|tell\s+me\s+about\s+)/i, '')
            .trim();
    }

    extractUrl(query) {
        // Try to find URL patterns
        const urlMatch = query.match(/(https?:\/\/[^\s]+|[a-zA-Z0-9.-]+\.(?:com|org|net|edu|gov|io)(?:\/[^\s]*)?)/i);
        if (urlMatch) {
            return this.normalizeUrl(urlMatch[1]);
        }
        
        // Extract from "go to" patterns
        const navMatch = query.match(/(?:go\s+to|visit|open|navigate\s+to)\s+([^\s]+)/i);
        if (navMatch) {
            return this.normalizeUrl(navMatch[1]);
        }
        
        return null;
    }

    normalizeUrl(url) {
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            return 'https://' + url;
        }
        return url;
    }

    extractClickTarget(query) {
        const clickMatch = query.match(/click\s+(?:on\s+)?(?:the\s+)?(.+)/i);
        return clickMatch ? clickMatch[1].trim() : null;
    }

    extractFillData(query, context) {
        const result = { value: null, field: null };
        
        // Try quoted text first
        if (context.quotedText.length > 0) {
            const quotedValue = context.quotedText[0].replace(/["']/g, '');
            const fieldMatch = query.match(new RegExp(`["']${quotedValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']\\s+(?:in|into)\\s+(?:the\\s+)?(.+)`, 'i'));
            if (fieldMatch) {
                result.value = quotedValue;
                result.field = fieldMatch[1].trim();
            }
        }
        
        // Fallback pattern matching
        if (!result.value) {
            const fillMatch = query.match(/(?:fill|type|enter)\\s+(.+?)\\s+(?:in|into)\\s+(?:the\\s+)?(.+)/i);
            if (fillMatch) {
                result.value = fillMatch[1].replace(/["']/g, '').trim();
                result.field = fillMatch[2].trim();
            }
        }
        
        return result;
    }

    extractScrollDirection(query) {
        if (/down|bottom/i.test(query)) return 'down';
        if (/up|top/i.test(query)) return 'up';
        if (/left/i.test(query)) return 'left';
        if (/right/i.test(query)) return 'right';
        return 'down'; // default
    }

    // Convert inferred action to browser agent command format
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

    // Get tool suggestions for user
    getSuggestions(partialQuery) {
        if (!partialQuery || partialQuery.length < 2) {
            return this.getCommonSuggestions();
        }
        
        const suggestions = [];
        const query = partialQuery.toLowerCase();
        
        // Find matching tools and examples
        for (const [toolName, toolInfo] of this.tools) {
            if (toolName.includes(query) || toolInfo.description.toLowerCase().includes(query)) {
                suggestions.push(...toolInfo.examples.slice(0, 2));
            }
        }
        
        // Add contextual suggestions
        if (query.includes('search') || query.includes('find')) {
            suggestions.push('search for latest news', 'find python tutorials');
        }
        
        if (query.includes('go') || query.includes('visit')) {
            suggestions.push('go to github.com', 'visit youtube.com');
        }
        
        return suggestions.slice(0, 4); // Limit to 4 suggestions
    }

    getCommonSuggestions() {
        return [
            'search for latest news',
            'go to github.com',
            'click login button',
            'scroll down'
        ];
    }
}

// Export for use in browser extension
if (typeof module !== 'undefined' && module.exports) {
    module.exports = LLMAgent;
}