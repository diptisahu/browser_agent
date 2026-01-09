// Configuration page JavaScript for Azure OpenAI setup

document.addEventListener('DOMContentLoaded', function() {
    loadCurrentConfig();
    setupEventListeners();
});

function setupEventListeners() {
    document.getElementById('configForm').addEventListener('submit', handleSubmit);
    document.getElementById('testBtn').addEventListener('click', testConnection);
    document.getElementById('backBtn').addEventListener('click', goBack);
}

async function loadCurrentConfig() {
    try {
        const response = await chrome.runtime.sendMessage({ action: 'getAIConfig' });
        
        if (response.success) {
            const config = response.config;
            updateStatusIndicator(config.isFullyConfigured);
            
            // Note: Don't load the actual API key for security reasons
            if (config.hasApiKey) {
                document.getElementById('apiKey').placeholder = '••••••••••••••••';
            }
            
            // Load other config values if available
            const result = await chrome.storage.sync.get(['azureOpenAIConfig']);
            if (result.azureOpenAIConfig) {
                const storedConfig = result.azureOpenAIConfig;
                if (storedConfig.endpoint) {
                    document.getElementById('endpoint').value = storedConfig.endpoint;
                }
                if (storedConfig.deploymentName) {
                    document.getElementById('deploymentName').value = storedConfig.deploymentName;
                }
                if (storedConfig.apiVersion) {
                    document.getElementById('apiVersion').value = storedConfig.apiVersion;
                }
            }
        }
    } catch (error) {
        console.error('Failed to load config:', error);
        showStatus('error', 'Failed to load current configuration');
    }
}

function updateStatusIndicator(isConfigured) {
    const indicator = document.getElementById('statusIndicator');
    const statusText = document.getElementById('statusText');
    
    if (isConfigured) {
        indicator.className = 'status-indicator configured';
        statusText.textContent = 'Azure OpenAI configured and ready';
    } else {
        indicator.className = 'status-indicator not-configured';
        statusText.textContent = 'Azure OpenAI not configured';
    }
}

async function handleSubmit(e) {
    e.preventDefault();
    
    const config = {
        apiKey: document.getElementById('apiKey').value.trim(),
        endpoint: document.getElementById('endpoint').value.trim(),
        deploymentName: document.getElementById('deploymentName').value.trim(),
        apiVersion: document.getElementById('apiVersion').value.trim()
    };
    
    // Validation
    if (!config.endpoint) {
        showStatus('error', 'Azure OpenAI endpoint is required');
        return;
    }
    
    if (!config.deploymentName) {
        showStatus('error', 'Deployment name is required');
        return;
    }
    
    if (!config.apiVersion) {
        showStatus('error', 'API version is required');
        return;
    }
    
    // Only update API key if a new one is provided
    if (!config.apiKey) {
        // Keep existing API key
        const result = await chrome.storage.sync.get(['azureOpenAIConfig']);
        if (result.azureOpenAIConfig && result.azureOpenAIConfig.apiKey) {
            config.apiKey = result.azureOpenAIConfig.apiKey;
        } else {
            showStatus('error', 'API key is required for new configuration');
            return;
        }
    }
    
    try {
        showStatus('info', 'Saving configuration...');
        
        const response = await chrome.runtime.sendMessage({
            action: 'configureAI',
            config: config
        });
        
        if (response.success) {
            showStatus('success', 'Configuration saved successfully!');
            updateStatusIndicator(true);
            
            // Clear the API key field for security
            document.getElementById('apiKey').value = '';
            document.getElementById('apiKey').placeholder = '••••••••••••••••';
        } else {
            showStatus('error', response.error || 'Failed to save configuration');
        }
    } catch (error) {
        console.error('Configuration error:', error);
        showStatus('error', 'Failed to save configuration: ' + error.message);
    }
}

async function testConnection() {
    const loading = document.getElementById('loading');
    const testBtn = document.getElementById('testBtn');
    
    try {
        loading.classList.add('show');
        testBtn.disabled = true;
        testBtn.textContent = 'Testing...';
        
        const response = await chrome.runtime.sendMessage({ action: 'testAIConnection' });
        
        if (response.success && response.result.success) {
            showStatus('success', '✅ Connection successful! Azure OpenAI is working correctly.');
        } else {
            const errorMsg = response.result?.error || 'Connection failed';
            showStatus('error', '❌ Connection failed: ' + errorMsg);
        }
    } catch (error) {
        console.error('Test connection error:', error);
        showStatus('error', '❌ Connection test failed: ' + error.message);
    } finally {
        loading.classList.remove('show');
        testBtn.disabled = false;
        testBtn.textContent = 'Test Connection';
    }
}

function showStatus(type, message) {
    const statusDiv = document.getElementById('statusMessage');
    statusDiv.className = `status ${type}`;
    statusDiv.textContent = message;
    statusDiv.classList.remove('hidden');
    
    // Auto-hide success messages after 3 seconds
    if (type === 'success') {
        setTimeout(() => {
            statusDiv.classList.add('hidden');
        }, 3000);
    }
}

function goBack() {
    // Close config window and open main popup
    window.close();
    chrome.action.openPopup();
}

// Handle keyboard shortcuts
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        goBack();
    }
    
    if (e.ctrlKey && e.key === 'Enter') {
        document.getElementById('configForm').dispatchEvent(new Event('submit'));
    }
});