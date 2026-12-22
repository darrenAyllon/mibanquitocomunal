// ============================================
// MODAL GLOBAL - Reemplaza alert() y confirm()
// ============================================
(function() {
  if (window.__MODAL_LOADED) return;
  window.__MODAL_LOADED = true;

  // Inyectar CSS del modal
  const style = document.createElement('style');
  style.textContent = `
    .modal-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(15, 10, 40, 0.85);
      backdrop-filter: blur(8px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 10000;
      opacity: 0;
      transition: opacity 0.3s ease;
      padding: 20px;
    }
    .modal-overlay.active {
      opacity: 1;
    }
    .modal-box {
      background: linear-gradient(135deg, #ffffff 0%, #f8f9fd 100%);
      border-radius: 20px;
      padding: 32px;
      max-width: 420px;
      width: 100%;
      box-shadow: 0 25px 60px rgba(124, 58, 237, 0.35);
      transform: scale(0.9) translateY(20px);
      transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
      text-align: center;
      position: relative;
      overflow: hidden;
    }
    .modal-overlay.active .modal-box {
      transform: scale(1) translateY(0);
    }
    body.dark-mode .modal-box {
      background: linear-gradient(135deg, #1e1b4b 0%, #312e81 100%);
      color: #e2e8f0;
    }
    .modal-box::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 4px;
      background: linear-gradient(90deg, #7c3aed 0%, #a855f7 50%, #d946ef 100%);
    }
    .modal-icon {
      width: 72px;
      height: 72px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 2rem;
      margin: 0 auto 20px;
      animation: modalPop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    @keyframes modalPop {
      0% { transform: scale(0); opacity: 0; }
      100% { transform: scale(1); opacity: 1; }
    }
    .modal-icon.success {
      background: rgba(16, 185, 129, 0.15);
      color: #10b981;
    }
    .modal-icon.error {
      background: rgba(239, 68, 68, 0.15);
      color: #ef4444;
    }
    .modal-icon.warning {
      background: rgba(245, 158, 11, 0.15);
      color: #f59e0b;
    }
    .modal-icon.info {
      background: rgba(124, 58, 237, 0.15);
      color: #7c3aed;
    }
    .modal-title {
      font-size: 1.4rem;
      font-weight: 800;
      margin-bottom: 12px;
      background: linear-gradient(90deg, #7c3aed, #d946ef);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }
    body.dark-mode .modal-title {
      background: linear-gradient(90deg, #a78bfa, #e879f9);
      -webkit-background-clip: text;
      background-clip: text;
    }
    .modal-message {
      font-size: 0.95rem;
      color: #64748b;
      line-height: 1.6;
      margin-bottom: 28px;
    }
    body.dark-mode .modal-message {
      color: #cbd5e1;
    }
    .modal-buttons {
      display: flex;
      gap: 12px;
      justify-content: center;
    }
    .modal-btn {
      padding: 12px 28px;
      border-radius: 12px;
      border: none;
      font-weight: 700;
      font-size: 0.92rem;
      cursor: pointer;
      transition: all 0.2s;
      font-family: inherit;
    }
    .modal-btn.primary {
      background: linear-gradient(135deg, #7c3aed 0%, #a855f7 100%);
      color: white;
      box-shadow: 0 4px 14px rgba(124, 58, 237, 0.4);
    }
    .modal-btn.primary:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(124, 58, 237, 0.5);
    }
    .modal-btn.secondary {
      background: #e5e7eb;
      color: #374151;
    }
    body.dark-mode .modal-btn.secondary {
      background: #334155;
      color: #e2e8f0;
    }
    .modal-btn.secondary:hover {
      background: #d1d5db;
    }
    body.dark-mode .modal-btn.secondary:hover {
      background: #475569;
    }
    .modal-btn:active {
      transform: translateY(0);
    }
    @media (max-width: 480px) {
      .modal-box {
        padding: 24px 20px;
      }
      .modal-title {
        font-size: 1.2rem;
      }
      .modal-buttons {
        flex-direction: column;
      }
      .modal-btn {
        width: 100%;
      }
    }
  `;
  document.head.appendChild(style);

  // Función para crear modal
  function createModal(type, title, message, buttons = []) {
    // Remover modal existente si hay
    const existing = document.querySelector('.modal-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';

    const iconMap = {
      success: '✅',
      error: '❌',
      warning: '⚠️',
      info: 'ℹ️'
    };

    const box = document.createElement('div');
    box.className = 'modal-box';
    box.innerHTML = `
      <div class="modal-icon ${type}">${iconMap[type] || 'ℹ️'}</div>
      <div class="modal-title">${title}</div>
      <div class="modal-message">${message}</div>
      <div class="modal-buttons"></div>
    `;

    const buttonsContainer = box.querySelector('.modal-buttons');
    buttons.forEach(btn => {
      const button = document.createElement('button');
      button.className = `modal-btn ${btn.class || 'primary'}`;
      button.textContent = btn.text;
      button.onclick = () => {
        overlay.classList.remove('active');
        setTimeout(() => overlay.remove(), 300);
        if (btn.action) btn.action();
      };
      buttonsContainer.appendChild(button);
    });

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    // Trigger animation
    setTimeout(() => overlay.classList.add('active'), 10);

    // Cerrar al hacer clic fuera
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('active');
        setTimeout(() => overlay.remove(), 300);
      }
    });

    return overlay;
  }

  // Reemplazar window.alert
  window.alert = function(message) {
    const type = /✅|éxito/i.test(message) ? 'success' :
                 /❌|error|incorrecto/i.test(message) ? 'error' :
                 /⚠️|advertencia|contacta/i.test(message) ? 'warning' : 'info';
    const title = type === 'success' ? '¡Éxito!' :
                  type === 'error' ? 'Error' :
                  type === 'warning' ? 'Atención' : 'Información';
    createModal(type, title, message, [
      { text: 'Aceptar', class: 'primary', action: null }
    ]);
  };

  // Reemplazar window.confirm
  window.confirm = function(message) {
    return new Promise((resolve) => {
      createModal('warning', 'Confirmar', message, [
        {
          text: 'Cancelar',
          class: 'secondary',
          action: () => resolve(false)
        },
        {
          text: 'Aceptar',
          class: 'primary',
          action: () => resolve(true)
        }
      ]);
    });
  };

  // API global para modales personalizados
  window.modalGlobal = {
    success: (title, message, callback) => {
      createModal('success', title, message, [
        { text: 'Aceptar', class: 'primary', action: callback }
      ]);
    },
    error: (title, message, callback) => {
      createModal('error', title, message, [
        { text: 'Aceptar', class: 'primary', action: callback }
      ]);
    },
    warning: (title, message, callback) => {
      createModal('warning', title, message, [
        { text: 'Aceptar', class: 'primary', action: callback }
      ]);
    },
    info: (title, message, callback) => {
      createModal('info', title, message, [
        { text: 'Aceptar', class: 'primary', action: callback }
      ]);
    },
    confirm: (title, message, onConfirm, onCancel) => {
      createModal('warning', title, message, [
        { text: 'Cancelar', class: 'secondary', action: onCancel },
        { text: 'Aceptar', class: 'primary', action: onConfirm }
      ]);
    }
  };

  console.log('✅ Modal global cargado');
})();