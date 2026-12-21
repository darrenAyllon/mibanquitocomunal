// ============================================
// SISTEMA DE MODALES GLOBALES
// Reemplaza todos los alert() nativos
// ============================================

class ModalGlobal {
    constructor() {
        this.backdrop = null;
        this.modal = null;
        this.onConfirm = null;
        this.init();
    }

    init() {
        this.backdrop = document.createElement('div');
        this.backdrop.className = 'modal-global-backdrop';
        this.modal = document.createElement('div');
        this.modal.className = 'modal-global';
        this.backdrop.appendChild(this.modal);
        document.body.appendChild(this.backdrop);

        this.backdrop.addEventListener('click', (e) => {
            if (e.target === this.backdrop) this.close();
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.backdrop.classList.contains('active')) {
                this.close();
            }
        });
    }

    show(options) {
        const {
            type = 'info',
            title = '',
            message = '',
            showCancel = false,
            confirmText = 'Aceptar',
            cancelText = 'Cancelar',
            onConfirm = null
        } = options;

        this.onConfirm = onConfirm;

        const icons = {
            success: '✅',
            error: '❌',
            warning: '⚠️',
            info: 'ℹ️'
        };

        this.modal.innerHTML = `
            <div class="modal-global-header">
                <div>
                    <div class="modal-global-icon ${type}">${icons[type] || icons.info}</div>
                    <h3 class="modal-global-title">${title}</h3>
                </div>
                <button class="modal-global-close" onclick="window.modalGlobal.close()">✕</button>
            </div>
            <div class="modal-global-body">
                <p class="modal-global-message">${message}</p>
            </div>
            <div class="modal-global-footer">
                ${showCancel ? `<button class="modal-global-btn secondary" onclick="window.modalGlobal.close()">${cancelText}</button>` : ''}
                <button class="modal-global-btn ${type === 'error' ? 'danger' : 'primary'}" id="modalGlobalConfirmBtn">${confirmText}</button>
            </div>
        `;

        const confirmBtn = document.getElementById('modalGlobalConfirmBtn');
        if (confirmBtn) {
            confirmBtn.addEventListener('click', () => {
                if (this.onConfirm) this.onConfirm();
                this.close();
            });
        }

        this.backdrop.classList.add('active');
    }

    close() {
        this.backdrop.classList.remove('active');
        this.onConfirm = null;
    }

    success(title, message, onConfirm = null) {
        this.show({ type: 'success', title, message, onConfirm });
    }

    error(title, message, onConfirm = null) {
        this.show({ type: 'error', title, message, onConfirm });
    }

    warning(title, message, onConfirm = null) {
        this.show({ type: 'warning', title, message, onConfirm });
    }

    info(title, message, onConfirm = null) {
        this.show({ type: 'info', title, message, onConfirm });
    }

    confirm(title, message, onConfirm, confirmText = 'Confirmar', cancelText = 'Cancelar') {
        this.show({
            type: 'warning',
            title,
            message,
            showCancel: true,
            confirmText,
            cancelText,
            onConfirm
        });
    }
}

window.modalGlobal = new ModalGlobal();