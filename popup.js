// Popup script for Browser Agent Extension

class PopupController {
    constructor() {
        this.initializeElements();
        this.setupEventListeners();
        this.loadHistory();
        this.loadLastCommand();
    }

    initializeElements() {
        this.commandInput = document.getElementById('commandInput');
        this.executeBtn = document.getElementById('executeBtn');
        this.clearBtn = document.getElementById('clearBtn');
        this.executeText = document.getElementById('executeText');
        this.loadingSpinner = document.getElementById('loadingSpinner');
        this.statusIndicator = document.getElementById('statusIndicator');
        this.statusText = document.getElementById('statusText');
        this.historyList = document.getElementById('historyList');
        this.clearHistoryBtn = document.getElementById('clearHistoryBtn');
        this.suggestionsList = document.getElementById('suggestionsList');
        this.configBtn = document.getElementById('configBtn');
        
        // Example chips
        this.exampleChips = document.querySelectorAll('.chip');
    }

    setupEventListeners() {
        // Execute button
        this.executeBtn.addEventListener('click', () => this.executeCommand());
        
        // Clear button
        this.clearBtn.addEventListener('click', () => this.clearInput());
        
        // Config button
        this.configBtn.addEventListener('click', () => this.openConfig());
        
        // Enter key in textarea
        this.commandInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.executeCommand();
            }
        });

        // Input change for saving and suggestions
        this.commandInput.addEventListener('input', (e) => {
            this.saveLastCommand();
            this.showSuggestions(e.target.value);
        });

        // Example chips
        this.exampleChips.forEach(chip => {
            chip.addEventListener('click', () => {
                this.commandInput.value = chip.dataset.command;
                this.commandInput.focus();
                this.saveLastCommand();
            });
        });

        // Clear history button
        this.clearHistoryBtn.addEventListener('click', () => this.clearHistory());

        // Auto-focus on input
        setTimeout(() => {
            this.commandInput.focus();
        }, 100);
    }

    async executeCommand() {
        const command = this.commandInput.value.trim();
        
        if (!command) {
            this.showStatus('Please enter a command', 'error');
            return;
        }

        // Show loading state
        this.setLoadingState(true);
        this.showStatus('Executing command...', 'loading');

        try {
            // Send command to background script
            const response = await this.sendMessage({
                action: 'executeCommand',
                command: command
            });

            if (response.success) {
                // Show inference information if available
                if (response.result && response.result.inference) {
                    const inference = response.result.inference;
                    this.showStatus(`${response.result.message} (${inference.tool}, confidence: ${Math.round(inference.confidence * 100)}%)`, 'success');
                } else {
                    this.showStatus('Command executed successfully!', 'success');
                }
                
                this.clearInput();
                this.loadHistory(); // Refresh history
                
                // Close popup after short delay for better UX
                setTimeout(() => {
                    window.close();
                }, 1000);
            } else {
                this.showStatus(`Error: ${response.error}`, 'error');
            }

        } catch (error) {
            console.error('Error executing command:', error);
            this.showStatus(`Error: ${error.message}`, 'error');
        } finally {
            this.setLoadingState(false);
        }
    }

    clearInput() {
        this.commandInput.value = '';
        this.commandInput.focus();
        this.saveLastCommand();
    }

    setLoadingState(loading) {
        this.executeBtn.disabled = loading;
        
        if (loading) {
            this.executeText.style.display = 'none';
            this.loadingSpinner.classList.remove('hidden');
        } else {
            this.executeText.style.display = 'inline';
            this.loadingSpinner.classList.add('hidden');
        }
    }

    showStatus(message, type = 'info') {
        this.statusText.textContent = message;
        
        // Update indicator color
        switch (type) {
            case 'success':
                this.statusIndicator.style.color = '#28a745';
                break;
            case 'error':
                this.statusIndicator.style.color = '#dc3545';
                break;
            case 'loading':
                this.statusIndicator.style.color = '#ffc107';
                break;
            default:
                this.statusIndicator.style.color = '#28a745';
        }

        // Auto-clear status after delay (except for errors)
        if (type !== 'error') {
            setTimeout(() => {
                this.showStatus('Ready');
            }, 3000);
        }
    }

    async loadHistory() {
        try {
            const response = await this.sendMessage({ action: 'getHistory' });
            
            if (response.success && response.history) {
                this.renderHistory(response.history);
            }
        } catch (error) {
            console.error('Error loading history:', error);
        }
    }

    renderHistory(history) {
        if (!history || history.length === 0) {
            this.historyList.innerHTML = '<div class="no-history">No recent actions</div>';
            return;
        }

        this.historyList.innerHTML = history.slice(0, 5).map(item => {
            const timeAgo = this.getTimeAgo(item.timestamp);
            const statusClass = item.status === 'success' ? 'success' : 
                               item.status === 'error' ? 'error' : '';
            
            return `
                <div class="history-item ${statusClass}">
                    <div class="history-item-command">${this.escapeHtml(item.command)}</div>
                    <div class="history-item-result">
                        ${this.escapeHtml(item.result || 'Executing...')} • ${timeAgo}
                    </div>
                </div>
            `;
        }).join('');
    }

    async clearHistory() {
        try {
            const response = await this.sendMessage({ action: 'clearHistory' });
            
            if (response.success) {
                this.loadHistory();
                this.showStatus('History cleared', 'success');
            }
        } catch (error) {
            console.error('Error clearing history:', error);
            this.showStatus('Error clearing history', 'error');
        }
    }

    saveLastCommand() {
        try {
            chrome.storage.local.set({
                lastCommand: this.commandInput.value
            });
        } catch (error) {
            console.error('Error saving last command:', error);
        }
    }

    async loadLastCommand() {
        try {
            const result = await chrome.storage.local.get('lastCommand');
            if (result.lastCommand) {
                this.commandInput.value = result.lastCommand;
            }
        } catch (error) {
            console.error('Error loading last command:', error);
        }
    }

    sendMessage(message) {
        return new Promise((resolve, reject) => {
            chrome.runtime.sendMessage(message, (response) => {
                if (chrome.runtime.lastError) {
                    reject(new Error(chrome.runtime.lastError.message));
                } else {
                    resolve(response);
                }
            });
        });
    }

    getTimeAgo(timestamp) {
        const now = Date.now();
        const diff = now - timestamp;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (days > 0) return `${days}d ago`;
        if (hours > 0) return `${hours}h ago`;
        if (minutes > 0) return `${minutes}m ago`;
        return 'Just now';
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    async showSuggestions(query) {
        if (!this.suggestionsList) return;
        
        if (!query || query.length < 2) {
            this.suggestionsList.style.display = 'none';
            return;
        }

        try {
            const response = await this.sendMessage({
                action: 'getSuggestions',
                query: query
            });

            if (response.success && response.suggestions && response.suggestions.length > 0) {
                this.renderSuggestions(response.suggestions);
                this.suggestionsList.style.display = 'block';
            } else {
                this.suggestionsList.style.display = 'none';
            }
        } catch (error) {
            console.error('Error getting suggestions:', error);
            this.suggestionsList.style.display = 'none';
        }
    }

    renderSuggestions(suggestions) {
        this.suggestionsList.innerHTML = suggestions.map(suggestion => `
            <div class="suggestion-item" data-suggestion="${this.escapeHtml(suggestion)}">
                ${this.escapeHtml(suggestion)}
            </div>
        `).join('');

        // Add click handlers to suggestions
        this.suggestionsList.querySelectorAll('.suggestion-item').forEach(item => {
            item.addEventListener('click', () => {
                this.commandInput.value = item.dataset.suggestion;
                this.commandInput.focus();
                this.saveLastCommand();
                this.suggestionsList.style.display = 'none';
            });
        });
    }

    openConfig() {
        // Open configuration page in new tab
        chrome.tabs.create({
            url: chrome.runtime.getURL('config.html'),
            active: true
        });
        window.close();
    }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new PopupController();
});

// Handle keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        window.close();
    }
});