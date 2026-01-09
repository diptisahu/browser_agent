# Optional: Python server for advanced NLP processing
# Run this separately and call from JavaScript via HTTP

from flask import Flask, request, jsonify
from flask_cors import CORS
import json
from extra.llm_agent import LLMAgent
import asyncio

app = Flask(__name__)
CORS(app)  # Allow requests from Chrome extension

# Initialize the LLM agent
llm_agent = LLMAgent()

@app.route('/api/infer', methods=['POST'])
def infer_action():
    try:
        data = request.get_json()
        user_query = data.get('query', '')
        
        if not user_query:
            return jsonify({'error': 'Query is required'}), 400
        
        # Run async function in event loop
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        result = loop.run_until_complete(llm_agent.infer_action(user_query))
        loop.close()
        
        return jsonify({
            'success': True,
            'inference': result,
            'formatted_command': llm_agent.format_command(result)
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/suggestions', methods=['POST'])
def get_suggestions():
    try:
        data = request.get_json()
        partial_query = data.get('query', '')
        
        suggestions = llm_agent.get_suggestions(partial_query)
        
        return jsonify({
            'success': True,
            'suggestions': suggestions
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'healthy'})

if __name__ == '__main__':
    print("Starting Python LLM Agent Server...")
    print("Server will run on http://localhost:5000")
    app.run(host='localhost', port=5000, debug=True)