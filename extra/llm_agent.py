# Python version of LLM Agent for reference
# This cannot run directly in Chrome extension but shows the logic

import re
import json
from typing import Dict, List, Tuple, Optional

class LLMAgent:
    def __init__(self):
        self.tools = {
            'search': {
                'description': 'Search for information on the web',
                'parameters': ['query'],
                'examples': ['search for latest news', 'google python tutorials', 'find weather forecast']
            },
            'navigate': {
                'description': 'Navigate to a specific website or URL',
                'parameters': ['url'],
                'examples': ['go to github.com', 'visit youtube.com', 'open reddit.com']
            },
            'click': {
                'description': 'Click on an element on the current page',
                'parameters': ['target'],
                'examples': ['click login button', 'click submit', 'click on search']
            },
            'fill': {
                'description': 'Fill a form field with text',
                'parameters': ['value', 'field'],
                'examples': ['fill "john@email.com" in email', 'type "password123" in password field']
            },
            'scroll': {
                'description': 'Scroll the page in a direction',
                'parameters': ['direction'],
                'examples': ['scroll down', 'scroll to bottom', 'scroll up']
            },
            'submit': {
                'description': 'Submit a form',
                'parameters': [],
                'examples': ['submit form', 'submit', 'send form']
            },
            'extract': {
                'description': 'Extract text content from the page',
                'parameters': [],
                'examples': ['get page text', 'extract content', 'read page']
            },
            'refresh': {
                'description': 'Refresh the current page',
                'parameters': [],
                'examples': ['refresh page', 'reload', 'refresh']
            }
        }
        
        self.intent_patterns = self._build_intent_patterns()
    
    def _build_intent_patterns(self) -> Dict[str, List[re.Pattern]]:
        return {
            'search': [
                re.compile(r'(?:search|google|find|look(?:\s+up)?|lookup)\s+(?:for\s+)?(.+)', re.IGNORECASE),
                re.compile(r'what\s+is\s+(.+)', re.IGNORECASE),
                re.compile(r'tell\s+me\s+about\s+(.+)', re.IGNORECASE)
            ],
            'navigate': [
                re.compile(r'(?:go\s+to|visit|open|navigate\s+to)\s+(.+)', re.IGNORECASE),
                re.compile(r'(https?://[^\s]+)', re.IGNORECASE),
                re.compile(r'(?:open|visit)\s+(.+?\.(?:com|org|net|edu|gov))', re.IGNORECASE)
            ],
            'click': [
                re.compile(r'click\s+(?:on\s+)?(?:the\s+)?(.+)', re.IGNORECASE),
                re.compile(r'press\s+(?:the\s+)?(.+)', re.IGNORECASE),
                re.compile(r'tap\s+(?:on\s+)?(.+)', re.IGNORECASE)
            ],
            'fill': [
                re.compile(r'(?:fill|type|enter)\s+["\']([^"\']+)["\']\s+(?:in|into)\s+(?:the\s+)?(.+)', re.IGNORECASE),
                re.compile(r'(?:fill|type|enter)\s+(.+?)\s+(?:in|into)\s+(?:the\s+)?(.+)', re.IGNORECASE),
                re.compile(r'input\s+["\']([^"\']+)["\']\s+(?:in|into)\s+(.+)', re.IGNORECASE)
            ],
            'scroll': [
                re.compile(r'scroll\s+(down|up|to\s+(?:top|bottom))', re.IGNORECASE),
                re.compile(r'(?:page\s+)?(down|up)', re.IGNORECASE)
            ],
            'submit': [
                re.compile(r'submit\s+(?:the\s+)?form', re.IGNORECASE),
                re.compile(r'send\s+form', re.IGNORECASE),
                re.compile(r'submit', re.IGNORECASE)
            ],
            'extract': [
                re.compile(r'(?:get|extract|read)\s+(?:page\s+)?(?:text|content)', re.IGNORECASE),
                re.compile(r'what\s+does\s+(?:this\s+)?page\s+say', re.IGNORECASE),
                re.compile(r'read\s+(?:this\s+)?page', re.IGNORECASE)
            ],
            'refresh': [
                re.compile(r'(?:refresh|reload)\s+(?:the\s+)?page', re.IGNORECASE),
                re.compile(r'refresh', re.IGNORECASE),
                re.compile(r'reload', re.IGNORECASE)
            ]
        }
    
    async def infer_action(self, user_query: str) -> Dict:
        normalized_query = user_query.lower().strip()
        
        # Try pattern-based inference first
        pattern_result = self._infer_from_patterns(normalized_query)
        if pattern_result['confidence'] > 0.8:
            return pattern_result
        
        # Fall back to context-based inference
        context_result = await self._infer_from_context(user_query, normalized_query)
        
        # Return the result with higher confidence
        return context_result if context_result['confidence'] > pattern_result['confidence'] else pattern_result
    
    def _infer_from_patterns(self, query: str) -> Dict:
        best_match = {'tool': 'search', 'parameters': {}, 'confidence': 0}
        
        for tool_name, patterns in self.intent_patterns.items():
            for pattern in patterns:
                match = pattern.search(query)
                if match:
                    confidence = self._calculate_pattern_confidence(match, pattern, query)
                    
                    if confidence > best_match['confidence']:
                        best_match = {
                            'tool': tool_name,
                            'parameters': self._extract_parameters(tool_name, match),
                            'confidence': confidence,
                            'reasoning': f'Matched pattern for {tool_name}: {pattern.pattern}'
                        }
        
        # Default to search if no strong pattern match
        if best_match['confidence'] < 0.3:
            best_match = {
                'tool': 'search',
                'parameters': {'query': query},
                'confidence': 0.5,
                'reasoning': 'Default to search for unclear intent'
            }
        
        return best_match
    
    async def _infer_from_context(self, original_query: str, normalized_query: str) -> Dict:
        context_analysis = self._analyze_query_context(normalized_query)
        
        # Score each tool based on context
        tool_scores = {}
        for tool_name, tool_info in self.tools.items():
            score = self._score_tool_for_context(tool_name, tool_info, context_analysis)
            tool_scores[tool_name] = score
        
        # Find the best scoring tool
        best_tool = max(tool_scores.items(), key=lambda x: x[1])
        tool_name, score = best_tool
        
        parameters = self._extract_contextual_parameters(tool_name, original_query, context_analysis)
        
        return {
            'tool': tool_name,
            'parameters': parameters,
            'confidence': min(score / 100, 0.95),
            'reasoning': f'Context analysis suggests {tool_name} (score: {score})'
        }
    
    def _analyze_query_context(self, query: str) -> Dict:
        return {
            'has_question_words': bool(re.search(r'\b(?:what|where|when|why|how|who)\b', query)),
            'has_action_words': bool(re.search(r'\b(?:click|press|tap|fill|type|enter|scroll|go|visit|open|search|find)\b', query)),
            'has_navigation_signals': bool(re.search(r'\b(?:\.com|\.org|\.net|https?://|website|site|page)\b', query)),
            'has_form_words': bool(re.search(r'\b(?:form|field|input|button|submit|login|register|password|email)\b', query)),
            'has_search_intent': bool(re.search(r'\b(?:search|find|look|google|information|about|learn)\b', query)),
            'has_directions': bool(re.search(r'\b(?:down|up|top|bottom|left|right)\b', query)),
            'quoted_text': re.findall(r'["\']([^"\']+)["\']', query),
            'word_count': len(query.split()),
            'starts_with_action': bool(re.search(r'^(?:click|go|search|find|fill|type|scroll|submit|refresh|open|visit)', query))
        }
    
    def _score_tool_for_context(self, tool_name: str, tool_info: Dict, context: Dict) -> int:
        score = 0
        
        if tool_name == 'search':
            if context['has_question_words']: score += 40
            if context['has_search_intent']: score += 30
            if not context['has_action_words']: score += 20
            if context['word_count'] > 2: score += 10
        elif tool_name == 'navigate':
            if context['has_navigation_signals']: score += 50
            if context['starts_with_action']: score += 30
        elif tool_name == 'click':
            if context['has_action_words']: score += 40
            if context['has_form_words']: score += 20
            if context['starts_with_action']: score += 20
        elif tool_name == 'fill':
            if context['quoted_text']: score += 40
            if context['has_form_words']: score += 30
        elif tool_name == 'scroll':
            if context['has_directions']: score += 35
        elif tool_name == 'submit':
            if context['has_form_words']: score += 40
        elif tool_name == 'extract':
            if context['has_question_words']: score += 35
        elif tool_name == 'refresh':
            score += 45 if 'refresh' in tool_name or 'reload' in tool_name else 0
        
        return score
    
    def _calculate_pattern_confidence(self, match, pattern, query: str) -> float:
        confidence = 0.7  # Base confidence
        
        # Boost for exact matches
        if len(match.group(0)) == len(query):
            confidence += 0.2
        
        # Boost for capturing groups
        if len(match.groups()) > 0 and match.group(1):
            confidence += 0.1
        
        # Reduce for partial matches
        if len(match.group(0)) < len(query) * 0.7:
            confidence -= 0.2
        
        return max(0, min(1, confidence))
    
    def _extract_parameters(self, tool_name: str, match) -> Dict:
        params = {}
        
        if tool_name == 'search':
            if len(match.groups()) > 0 and match.group(1):
                params['query'] = match.group(1).strip()
        elif tool_name == 'navigate':
            if len(match.groups()) > 0 and match.group(1):
                params['url'] = self._normalize_url(match.group(1).strip())
        elif tool_name == 'click':
            if len(match.groups()) > 0 and match.group(1):
                params['target'] = match.group(1).strip()
        elif tool_name == 'fill':
            if len(match.groups()) > 1 and match.group(1) and match.group(2):
                params['value'] = match.group(1).strip()
                params['field'] = match.group(2).strip()
        elif tool_name == 'scroll':
            if len(match.groups()) > 0 and match.group(1):
                params['direction'] = match.group(1).strip()
        
        return params
    
    def _extract_contextual_parameters(self, tool_name: str, query: str, context: Dict) -> Dict:
        params = {}
        
        if tool_name == 'search':
            params['query'] = self._clean_search_query(query)
        elif tool_name == 'navigate':
            url = self._extract_url(query)
            if url:
                params['url'] = url
        elif tool_name == 'click':
            click_target = self._extract_click_target(query)
            if click_target:
                params['target'] = click_target
        elif tool_name == 'fill':
            fill_data = self._extract_fill_data(query, context)
            if fill_data['value'] and fill_data['field']:
                params['value'] = fill_data['value']
                params['field'] = fill_data['field']
        elif tool_name == 'scroll':
            params['direction'] = self._extract_scroll_direction(query)
        
        return params
    
    def _clean_search_query(self, query: str) -> str:
        query = re.sub(r'^(?:search|google|find|look(?:\s+up)?|lookup)\s+(?:for\s+)?', '', query, flags=re.IGNORECASE)
        query = re.sub(r'^(?:what\s+is\s+|tell\s+me\s+about\s+)', '', query, flags=re.IGNORECASE)
        return query.strip()
    
    def _extract_url(self, query: str) -> Optional[str]:
        url_match = re.search(r'(https?://[^\s]+|[a-zA-Z0-9.-]+\.(?:com|org|net|edu|gov|io)(?:/[^\s]*)?)', query, re.IGNORECASE)
        if url_match:
            return self._normalize_url(url_match.group(1))
        
        nav_match = re.search(r'(?:go\s+to|visit|open|navigate\s+to)\s+([^\s]+)', query, re.IGNORECASE)
        if nav_match:
            return self._normalize_url(nav_match.group(1))
        
        return None
    
    def _normalize_url(self, url: str) -> str:
        if not url.startswith(('http://', 'https://')):
            return 'https://' + url
        return url
    
    def _extract_click_target(self, query: str) -> Optional[str]:
        click_match = re.search(r'click\s+(?:on\s+)?(?:the\s+)?(.+)', query, re.IGNORECASE)
        return click_match.group(1).strip() if click_match else None
    
    def _extract_fill_data(self, query: str, context: Dict) -> Dict[str, Optional[str]]:
        result = {'value': None, 'field': None}
        
        # Try quoted text first
        if context['quoted_text']:
            quoted_value = context['quoted_text'][0]
            field_pattern = rf'["\'{re.escape(quoted_value)}["\']\\s+(?:in|into)\\s+(?:the\\s+)?(.+)'
            field_match = re.search(field_pattern, query, re.IGNORECASE)
            if field_match:
                result['value'] = quoted_value
                result['field'] = field_match.group(1).strip()
        
        # Fallback pattern matching
        if not result['value']:
            fill_match = re.search(r'(?:fill|type|enter)\s+(.+?)\s+(?:in|into)\s+(?:the\s+)?(.+)', query, re.IGNORECASE)
            if fill_match:
                result['value'] = fill_match.group(1).replace('"', '').replace("'", '').strip()
                result['field'] = fill_match.group(2).strip()
        
        return result
    
    def _extract_scroll_direction(self, query: str) -> str:
        if re.search(r'down|bottom', query, re.IGNORECASE):
            return 'down'
        elif re.search(r'up|top', query, re.IGNORECASE):
            return 'up'
        elif re.search(r'left', query, re.IGNORECASE):
            return 'left'
        elif re.search(r'right', query, re.IGNORECASE):
            return 'right'
        return 'down'  # default
    
    def format_command(self, inference: Dict) -> str:
        tool = inference['tool']
        parameters = inference['parameters']
        
        if tool == 'search':
            return f"search for {parameters.get('query', 'unknown')}"
        elif tool == 'navigate':
            return f"go to {parameters.get('url', 'unknown')}"
        elif tool == 'click':
            return f"click {parameters.get('target', 'unknown')}"
        elif tool == 'fill':
            return f"fill \"{parameters.get('value', '')}\" in {parameters.get('field', 'unknown')}"
        elif tool == 'scroll':
            return f"scroll {parameters.get('direction', 'down')}"
        elif tool == 'submit':
            return 'submit'
        elif tool == 'extract':
            return 'get text'
        elif tool == 'refresh':
            return 'refresh'
        else:
            return f"search for {parameters.get('query', 'unknown')}"
    
    def get_suggestions(self, partial_query: str) -> List[str]:
        if not partial_query or len(partial_query) < 2:
            return self._get_common_suggestions()
        
        suggestions = []
        query = partial_query.lower()
        
        # Find matching tools and examples
        for tool_name, tool_info in self.tools.items():
            if query in tool_name or query in tool_info['description'].lower():
                suggestions.extend(tool_info['examples'][:2])
        
        # Add contextual suggestions
        if 'search' in query or 'find' in query:
            suggestions.extend(['search for latest news', 'find python tutorials'])
        
        if 'go' in query or 'visit' in query:
            suggestions.extend(['go to github.com', 'visit youtube.com'])
        
        return suggestions[:4]  # Limit to 4 suggestions
    
    def _get_common_suggestions(self) -> List[str]:
        return [
            'search for latest news',
            'go to github.com',
            'click login button',
            'scroll down'
        ]

# Example usage (this would be in a separate Python application)
if __name__ == "__main__":
    import asyncio
    
    async def main():
        agent = LLMAgent()
        
        # Test commands
        test_commands = [
            "search for python tutorials",
            "go to github.com",
            "click login button",
            "fill john@example.com in email field",
            "scroll down"
        ]
        
        for command in test_commands:
            result = await agent.infer_action(command)
            print(f"Command: {command}")
            print(f"Result: {json.dumps(result, indent=2)}")
            print(f"Formatted: {agent.format_command(result)}")
            print("-" * 50)
    
    asyncio.run(main())