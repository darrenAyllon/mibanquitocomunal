const BCUtils = {
    formatCurrency(amount) {
        const num = parseFloat(amount) || 0;
        return new Intl.NumberFormat('es-PE', {
            style: 'currency', currency: 'PEN',
            minimumFractionDigits: 2, maximumFractionDigits: 2
        }).format(num);
    },
    formatDate(date) {
        if (!date) return '—';
        const d = new Date(date);
        return d.toLocaleDateString('es-PE', { year: 'numeric', month: 'short', day: 'numeric' });
    },
    validateDNI(dni) { return /^\d{8}$/.test(dni); },
    showError(message) {
        const errorDiv = document.getElementById('error-msg');
        const errorText = document.getElementById('error-text');
        if (errorDiv && errorText) { errorText.textContent = message; errorDiv.style.display = 'block'; }
    },
    hideError() {
        const errorDiv = document.getElementById('error-msg');
        if (errorDiv) errorDiv.style.display = 'none';
    },
    getCurrentWeek(cycleStartDate) {
        if (!cycleStartDate) return 1;
        const start = new Date(cycleStartDate);
        const now = new Date();
        const diffTime = Math.abs(now - start);
        const diffWeeks = Math.ceil(diffTime / (1000 * 60 * 60 * 24 * 7));
        return Math.max(1, diffWeeks);
    }
};
window.BCUtils = BCUtils;