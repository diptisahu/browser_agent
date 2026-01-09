# 🔗 Sequential LLM Agent Guide

## Overview

The Sequential LLM Agent extends your browser assistant to handle **multi-step tasks** by predicting sequences of tools instead of just single actions.

## Key Features

### ✨ Before (Single Tool)
```
Input: "search for cats"
Output: {"tool": "search", "parameters": {"query": "cats"}}
```

### 🚀 After (Sequential Tools)
```
Input: "go to linkedin.com and search for MLE roles"
Output: {
  "type": "sequence",
  "actions": [
    {"tool": "navigate", "parameters": {"url": "https://linkedin.com"}},
    {"tool": "click", "parameters": {"target": "search"}},
    {"tool": "fill", "parameters": {"value": "MLE roles", "field": "search"}},
    {"tool": "submit", "parameters": {}}
  ]
}
```

## Files Created

1. **`sequential-llm-agent.js`** - Enhanced LLM agent with sequential prediction
2. **`sequential-background.js`** - Background script that executes sequences
3. **`test-sequential.html`** - Test page for trying out the functionality

## How to Use

### Option 1: Replace Existing Files

To use sequential functionality, update your manifest.json:

```json
{
  "background": {
    "service_worker": "sequential-background.js"
  },
  "web_accessible_resources": [{
    "resources": ["sequential-llm-agent.js"],
    "matches": ["<all_urls>"]
  }]
}
```

### Option 2: Test First

1. Open `test-sequential.html` in your browser
2. Test various commands to see how they're parsed
3. Try the example commands provided

## Example Commands

### Single-Step Commands
- `"search for python tutorials"`
- `"go to github.com"`
- `"click login button"`

### Multi-Step Commands  
- `"go to linkedin.com and search for MLE roles"`
- `"visit amazon.com and search for laptops"`
- `"go to doordash.com and add biryani to my cart"`
- `"navigate to youtube.com and search for coding tutorials"`

## How It Works

### 1. Input Analysis
The AI analyzes the user input to determine if it requires:
- **Single action**: Direct, one-step task
- **Sequential actions**: Multi-step workflow

### 2. Tool Sequence Planning
For complex tasks, the AI:
- Breaks down the request into logical steps
- Maps each step to available tools
- Adds appropriate wait times between actions
- Provides confidence scores and reasoning

### 3. Sequential Execution
The background script:
- Executes actions in order
- Waits for page loads and interactions
- Handles errors gracefully
- Provides progress feedback

## Response Formats

### Single Action Response
```json
{
    "type": "single",
    "action": {
        "tool": "search",
        "parameters": {"query": "python tutorials"},
        "confidence": 0.95,
        "reasoning": "Simple search query"
    }
}
```

### Sequential Actions Response
```json
{
    "type": "sequence",
    "actions": [
        {
            "tool": "navigate",
            "parameters": {"url": "https://linkedin.com"},
            "confidence": 0.98,
            "reasoning": "Step 1: Navigate to LinkedIn",
            "waitAfter": 3000
        },
        {
            "tool": "click",
            "parameters": {"target": "search"},
            "confidence": 0.85,
            "reasoning": "Step 2: Click search field"
        }
    ],
    "totalConfidence": 0.90,
    "sequenceReasoning": "Multi-step task: navigate then search"
}
```

## Configuration

The sequential agent uses the same Azure OpenAI configuration as your existing agent:

- API Key
- Endpoint URL  
- Deployment Name
- API Version

## Error Handling

### Sequence Execution
- **Critical errors** (navigation failures): Stop sequence
- **Non-critical errors** (click/fill failures): Continue sequence
- **User cancellation**: Stop sequence immediately

### Fallback Behavior
- If AI parsing fails: Default to single search action
- If Azure OpenAI is unavailable: Error message with suggestion
- If individual steps fail: Detailed error reporting

## Performance Considerations

### Optimizations
- Intelligent tab reuse for similar domains
- Configurable wait times between actions
- Progress tracking for long sequences
- User cancellation support

### Limits
- Maximum sequence length: ~6-8 actions
- Total execution timeout: ~2 minutes
- Individual action timeout: ~15 seconds

## Integration Notes

### Backward Compatibility
- Existing single-tool functionality preserved
- Same configuration system
- Compatible with current popup UI

### Extension Integration
To integrate with your existing extension:

1. Copy the new agent files
2. Update manifest.json to use sequential-background.js
3. Optional: Update popup.js to show sequence progress
4. Test with your existing Azure OpenAI configuration

## Troubleshooting

### Common Issues

**"Azure OpenAI not configured"**
- Ensure API key and endpoint are set in extension popup

**"Sequence execution stopped"**
- Check if user manually stopped or navigation failed
- Review sequence step-by-step in browser console

**"Failed to parse AI response"**
- AI response format issue - will fallback to search
- Check your Azure OpenAI deployment is working

### Debugging

Enable debug logging:
```javascript
console.log('LLM Agent Inference:', inference);
```

View execution steps:
```javascript
console.log(`Executing step ${currentStep}/${actions.length}:`, action);
```

## Next Steps

1. **Test the functionality** with `test-sequential.html`
2. **Replace your background script** with `sequential-background.js`
3. **Update your manifest.json** to reference the new files
4. **Try complex commands** like "go to linkedin.com and search for jobs"

The sequential LLM agent transforms single-action commands into powerful multi-step workflows! 🚀