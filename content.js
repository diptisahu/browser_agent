// Content script for Browser Agent Extension
// Handles DOM manipulation and page interactions

class PageAgent {
    constructor() {
        this.setupMessageListener();
        this.injectStyles();
    }

    setupMessageListener() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message.action === 'performPageAction') {
                this.handlePageAction(message.command, sendResponse);
                return true; // Keep message channel open for async response
            }
        });
    }

    injectStyles() {
        // Inject styles for visual feedback
        const style = document.createElement('style');
        style.textContent = `
            .browser-agent-highlight {
                outline: 2px solid #667eea !important;
                outline-offset: 2px !important;
                background-color: rgba(102, 126, 234, 0.1) !important;
                transition: all 0.3s ease !important;
            }
            
            .browser-agent-notification {
                position: fixed;
                top: 20px;
                right: 20px;
                background: #667eea;
                color: white;
                padding: 12px 20px;
                border-radius: 8px;
                z-index: 10000;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                font-size: 14px;
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
                animation: slideIn 0.3s ease;
            }
            
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            
            .browser-agent-loading {
                display: inline-block;
                width: 12px;
                height: 12px;
                border: 2px solid rgba(255,255,255,0.3);
                border-top: 2px solid white;
                border-radius: 50%;
                animation: spin 1s linear infinite;
                margin-left: 8px;
            }
            
            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }
        `;
        document.head.appendChild(style);
    }

    async handlePageAction(command, sendResponse) {
        try {
            const normalizedCommand = command.toLowerCase().trim();
            let result;

            // Show loading notification
            this.showNotification('Processing command...', true);

            if (normalizedCommand.includes('click')) {
                result = await this.handleClickAction(normalizedCommand);
            } else if (normalizedCommand.includes('scroll')) {
                result = await this.handleScrollAction(normalizedCommand);
            } else if (normalizedCommand.includes('fill') || normalizedCommand.includes('type')) {
                result = await this.handleFillAction(normalizedCommand);
            } else if (normalizedCommand.includes('submit')) {
                result = await this.handleSubmitAction(normalizedCommand);
            } else if (normalizedCommand.includes('refresh') || normalizedCommand.includes('reload')) {
                result = await this.handleRefreshAction();
            } else if (normalizedCommand.includes('close tab')) {
                result = await this.handleCloseTabAction();
            } else if (normalizedCommand.includes('get text') || normalizedCommand.includes('extract text')) {
                result = await this.handleGetTextAction();
            } else {
                result = { message: `Action not recognized: ${command}` };
            }

            // Show success notification
            this.showNotification(result.message, false, 'success');
            sendResponse({ success: true, ...result });

        } catch (error) {
            console.error('Error performing page action:', error);
            this.showNotification(`Error: ${error.message}`, false, 'error');
            sendResponse({ success: false, error: error.message });
        }
    }

    async handleClickAction(command) {
        // Extract what to click from command
        const clickTargets = this.extractClickTarget(command);
        
        for (const target of clickTargets) {
            const element = this.findElement(target);
            if (element) {
                this.highlightElement(element);
                await this.sleep(500);
                element.click();
                return { message: `Clicked on: ${target}` };
            }
        }

        throw new Error('Could not find element to click');
    }

    extractClickTarget(command) {
        const targets = [];
        
        // Common button/link text patterns
        const buttonPatterns = [
            /click (?:on )?["']([^"']+)["']/i,
            /click (?:on )?(?:the )?([a-zA-Z\s]+)(?:button|link|tab)/i,
            /click (?:on )?(?:the )?([a-zA-Z\s]+)/i
        ];

        for (const pattern of buttonPatterns) {
            const match = command.match(pattern);
            if (match) {
                targets.push(match[1].trim());
            }
        }

        // Fallback common targets
        if (targets.length === 0) {
            if (command.includes('search')) targets.push('search', 'Search');
            if (command.includes('submit')) targets.push('submit', 'Submit');
            if (command.includes('login')) targets.push('login', 'Login', 'Sign in');
            if (command.includes('signup')) targets.push('signup', 'Sign up', 'Register');
        }

        return targets;
    }

    findElement(target) {
        const selectors = [
            // Exact text match
            `button:contains("${target}")`,
            `a:contains("${target}")`,
            `input[value="${target}"]`,
            `input[placeholder*="${target}"]`,
            
            // Partial text match
            `button[aria-label*="${target}"]`,
            `a[aria-label*="${target}"]`,
            `[role="button"]:contains("${target}")`,
            
            // Common selectors
            `button[type="submit"]`,
            `input[type="submit"]`,
            `.btn:contains("${target}")`,
            `.button:contains("${target}")`
        ];

        // Custom :contains selector
        const elements = document.querySelectorAll('button, a, input, [role="button"]');
        
        for (const element of elements) {
            const text = element.textContent?.toLowerCase() || '';
            const value = element.value?.toLowerCase() || '';
            const placeholder = element.placeholder?.toLowerCase() || '';
            const ariaLabel = element.getAttribute('aria-label')?.toLowerCase() || '';
            
            const targetLower = target.toLowerCase();
            
            if (text.includes(targetLower) || 
                value.includes(targetLower) || 
                placeholder.includes(targetLower) || 
                ariaLabel.includes(targetLower)) {
                return element;
            }
        }

        return null;
    }

    async handleScrollAction(command) {
        if (command.includes('down')) {
            window.scrollBy(0, window.innerHeight * 0.8);
            return { message: 'Scrolled down' };
        } else if (command.includes('up')) {
            window.scrollBy(0, -window.innerHeight * 0.8);
            return { message: 'Scrolled up' };
        } else if (command.includes('top')) {
            window.scrollTo(0, 0);
            return { message: 'Scrolled to top' };
        } else if (command.includes('bottom')) {
            window.scrollTo(0, document.body.scrollHeight);
            return { message: 'Scrolled to bottom' };
        }

        // Default scroll down
        window.scrollBy(0, window.innerHeight * 0.8);
        return { message: 'Scrolled down' };
    }

    async handleFillAction(command) {
        // Extract field and value from command
        const match = command.match(/(?:fill|type)\s+["']([^"']+)["']\s+(?:in|into|with)\s+["']([^"']+)["']/i) ||
                     command.match(/(?:fill|type)\s+([^"'\s]+)\s+(?:in|into|with)\s+([^"'\s]+)/i);

        if (!match) {
            throw new Error('Could not parse fill command. Use format: "fill [value] in [field]"');
        }

        const value = match[1];
        const fieldName = match[2];

        const field = this.findInputField(fieldName);
        if (!field) {
            throw new Error(`Could not find field: ${fieldName}`);
        }

        this.highlightElement(field);
        await this.sleep(500);
        
        field.focus();
        field.value = value;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));

        return { message: `Filled "${fieldName}" with "${value}"` };
    }

    findInputField(fieldName) {
        const inputs = document.querySelectorAll('input, textarea, select');
        const fieldLower = fieldName.toLowerCase();

        for (const input of inputs) {
            const name = input.name?.toLowerCase() || '';
            const id = input.id?.toLowerCase() || '';
            const placeholder = input.placeholder?.toLowerCase() || '';
            const label = input.getAttribute('aria-label')?.toLowerCase() || '';

            if (name.includes(fieldLower) || 
                id.includes(fieldLower) || 
                placeholder.includes(fieldLower) || 
                label.includes(fieldLower)) {
                return input;
            }
        }

        return null;
    }

    async handleSubmitAction() {
        // Find submit button or form
        const submitBtn = document.querySelector('button[type="submit"], input[type="submit"], .submit-btn, .btn-submit') ||
                         document.querySelector('button:contains("Submit"), button:contains("Search"), button:contains("Go")');

        if (submitBtn) {
            this.highlightElement(submitBtn);
            await this.sleep(500);
            submitBtn.click();
            return { message: 'Submitted form' };
        }

        // Try to submit first form on page
        const form = document.querySelector('form');
        if (form) {
            form.submit();
            return { message: 'Submitted form' };
        }

        throw new Error('Could not find form to submit');
    }

    async handleRefreshAction() {
        window.location.reload();
        return { message: 'Page refreshed' };
    }

    async handleCloseTabAction() {
        // This needs to be handled by background script
        chrome.runtime.sendMessage({ action: 'closeCurrentTab' });
        return { message: 'Closing tab...' };
    }

    async handleGetTextAction() {
        const text = document.body.innerText.slice(0, 1000); // First 1000 characters
        return { 
            message: 'Extracted page text',
            text: text
        };
    }

    highlightElement(element) {
        element.classList.add('browser-agent-highlight');
        setTimeout(() => {
            element.classList.remove('browser-agent-highlight');
        }, 2000);
    }

    showNotification(message, isLoading = false, type = 'info') {
        // Remove existing notifications
        const existing = document.querySelector('.browser-agent-notification');
        if (existing) existing.remove();

        const notification = document.createElement('div');
        notification.className = 'browser-agent-notification';
        
        if (type === 'error') {
            notification.style.background = '#dc3545';
        } else if (type === 'success') {
            notification.style.background = '#28a745';
        }

        notification.innerHTML = message + (isLoading ? '<span class="browser-agent-loading"></span>' : '');
        document.body.appendChild(notification);

        if (!isLoading) {
            setTimeout(() => {
                notification.remove();
            }, 3000);
        }
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Initialize page agent when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new PageAgent());
} else {
    new PageAgent();
}