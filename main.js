document.addEventListener('DOMContentLoaded', () => {
  const mouth = document.getElementById('ai-mouth');
  const chatInput = document.getElementById('chat-input');
  const sendBtn = document.getElementById('send-btn');
  const messagesContainer = document.getElementById('messages');

  // État initial (repos)
  mouth.className = 'ai-mouth idle';

  // Simulation de l'état vocal de l'IA
  let talkTimeout;
  const setAiTalking = (durationMs) => {
    mouth.className = 'ai-mouth talking';
    clearTimeout(talkTimeout);
    talkTimeout = setTimeout(() => {
      mouth.className = 'ai-mouth idle';
    }, durationMs);
  };

  // Ajout d'un message dans l'interface
  const addMessage = (text, sender) => {
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${sender}`;
    msgDiv.textContent = text;
    messagesContainer.appendChild(msgDiv);
    
    // Auto-scroll vers le bas
    setTimeout(() => {
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }, 10);
  };

  // Gestion de l'envoi
  const handleSend = () => {
    const text = chatInput.value.trim();
    if (!text) return;

    // Message utilisateur
    addMessage(text, 'user');
    chatInput.value = '';

    // Envoi au LLM
    if (typeof askLLM === 'function') {
      askLLM(text);
    }
  };

  // Écouteurs d'événements
  sendBtn.addEventListener('click', handleSend);
  chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      handleSend();
    }
  });
  
  // Scroller en bas au chargement initial
  messagesContainer.scrollTop = messagesContainer.scrollHeight;

  // Logique de la modale des paramètres
  const settingsBtn = document.getElementById('settings-btn');
  const settingsModal = document.getElementById('settings-modal');
  const closeSettings = document.getElementById('close-settings');
  const toggleTextMode = document.getElementById('toggle-text-mode');
  const toggleHistoryMode = document.getElementById('toggle-history-mode');
  const textInputArea = document.getElementById('text-input-area');

  settingsBtn.addEventListener('click', () => {
    settingsModal.classList.add('active');
  });

  closeSettings.addEventListener('click', () => {
    settingsModal.classList.remove('active');
  });

  // Fermer la modale en cliquant à l'extérieur
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) {
      settingsModal.classList.remove('active');
    }
  });

  // Gérer le bascule de la saisie textuelle
  toggleTextMode.addEventListener('change', (e) => {
    if (e.target.checked) {
      textInputArea.style.display = 'flex';
      chatInput.focus();
    } else {
      textInputArea.style.display = 'none';
    }
  });

  // Gérer le bascule de l'historique
  toggleHistoryMode.addEventListener('change', (e) => {
    if (e.target.checked) {
      messagesContainer.style.display = 'flex';
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
    } else {
      messagesContainer.style.display = 'none';
    }
  });

  // Contrôles de la fenêtre Electron
  const closeBtn = document.querySelector('.control.close');
  const minBtn = document.querySelector('.control.minimize');

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      if (window.electronAPI) window.electronAPI.closeWindow();
    });
  }

  if (minBtn) {
    minBtn.addEventListener('click', () => {
      if (window.electronAPI) window.electronAPI.minimizeWindow();
    });
  }

  // ==========================================
  // ÉCOUTE CONTINUE & INTÉGRATION DE L'IA (MOCK/LOCAL)
  // ==========================================
  const avatarContainer = document.querySelector('.ai-avatar-container');
  let appState = 'IDLE'; // IDLE, WAKE_WORD, LISTENING, THINKING, SPEAKING
  let silenceTimeout;
  let queryBuffer = "";

  // Déclaration globale pour l'utiliser dans handleSend
  window.askLLM = async (query) => {
    appState = 'THINKING';
    mouth.className = 'ai-mouth thinking'; // Active l'animation de réflexion (vague blanche)
    avatarContainer.classList.remove('listening-mode'); // L'orbe se réduit, l'IA réfléchit
    
    // Tentative de connexion à un modèle local (ex: Ollama)
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s de timeout pour laisser le temps au modèle de se charger en mémoire la première fois
      const response = await fetch("http://localhost:11434/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "phi3", // Remplacez par le nom de votre modèle (e.g., phi3, mistral)
          prompt: "Tu es Jarvis, réponds de manière concise en français: " + query,
          stream: false
        }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      
      const data = await response.json();
      if (!response.ok || !data.response) {
        throw new Error("Erreur Ollama (ex: modèle non installé)");
      }
      speakResponse(data.response);
    } catch (e) {
      // Simulation (Mock)
      console.log("Erreur ou aucun cerveau local fluide détecté. Utilisation de la simulation.");
      speakResponse("Je simule une réponse car j'ai bien entendu : " + query);
    }
  };
  const askLLM = window.askLLM;

  const speakResponse = (text) => {
    appState = 'SPEAKING';
    if (messagesContainer.style.display !== 'none') addMessage(text, 'ai');
    
    // Annule la synthèse précédente si existante
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'fr-FR';
    utterance.rate = 1.15; // Légère accélération de la voix
    
    utterance.onstart = () => {
      // Quand elle commence à parler, la bouche s'anime
      mouth.className = 'ai-mouth talking';
    };
    
    utterance.onend = () => {
      // Quand elle finit, elle redevient discrète (points)
      mouth.className = 'ai-mouth idle';
      appState = 'IDLE';
    };
    
    window.speechSynthesis.speak(utterance);
  };

  const triggerWakeWord = () => {
    if (appState !== 'IDLE') return;
    appState = 'LISTENING'; // Passe immédiatement en écoute pour ne perdre aucun mot
    queryBuffer = "";
    avatarContainer.classList.add('listening-mode'); // Agrandissement de l'orbe
    
    // Elle dit "Oui ?"
    const utterance = new SpeechSynthesisUtterance("Oui ?");
    utterance.lang = 'fr-FR';
    window.speechSynthesis.speak(utterance);
    
    if (messagesContainer.style.display !== 'none') {
      addMessage("Écoute en cours...", 'ai');
    }
  };

  // 1. Détection "Jarvis" via SpeechRecognition
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognition) {
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'fr-FR';

    recognition.onresult = (event) => {
      const last = event.results.length - 1;
      const transcript = event.results[last][0].transcript.toLowerCase().trim();
      
      if (appState === 'IDLE') {
        if (transcript.includes('jarvis') || transcript.includes('jervis') || transcript.includes('tarvis') || transcript.includes('chervis')) {
          triggerWakeWord();
        }
      } else if (appState === 'LISTENING') {
        clearTimeout(silenceTimeout);
        // On récupère le texte lu après "Jarvis"
        if (transcript.length > 0) {
          queryBuffer = transcript;
        }
        
        // Si silence de courte durée (800ms), on valide la question immédiatement
        silenceTimeout = setTimeout(() => {
          if (queryBuffer.length > 2) {
            // Suppression du mot "jarvis" s'il a été re-capté
            let finalQuery = queryBuffer.replace(/jarvis/gi, '').trim();
            if (finalQuery.length > 2) {
              if (messagesContainer.style.display !== 'none') addMessage(finalQuery, 'user');
              askLLM(finalQuery);
            } else {
              // Juste "Jarvis" puis silence complet
              avatarContainer.classList.remove('listening-mode');
              appState = 'IDLE';
            }
          } else {
            avatarContainer.classList.remove('listening-mode');
            appState = 'IDLE';
          }
        }, 800); 
      }
    };

    // Relance automatique
    recognition.onend = () => {
      setTimeout(() => { try { recognition.start(); } catch (e) {} }, 1000);
    };

    try { recognition.start(); } catch(e) {}
  } else {
    console.warn("L'API SpeechRecognition n'est pas supportée par ce navigateur.");
  }

  // 2. Détection du Double Clap via Web Audio API
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    // Demande l'accès au micro
    navigator.mediaDevices.getUserMedia({ audio: true })
      .then(stream => {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const analyser = audioContext.createAnalyser();
        const microphone = audioContext.createMediaStreamSource(stream);
        
        analyser.fftSize = 512;
        microphone.connect(analyser);
        
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        
        let lastClapTime = 0;
        let clapCount = 0;
        
        const detectClap = () => {
          analyser.getByteTimeDomainData(dataArray);
          
          let localMax = 0;
          for (let i = 0; i < bufferLength; i++) {
            const val = Math.abs(dataArray[i] - 128);
            if (val > localMax) localMax = val;
          }
          
          // Seuil de détection pour un clap (40 est un seuil de bruit très fort)
          if (localMax > 40) {
            const now = Date.now();
            if (now - lastClapTime > 200) { // Anti-rebond de 200ms
              if (now - lastClapTime < 800) { // Si moins de 800ms se sont écoulés depuis le dernier clap
                clapCount++;
                if (clapCount === 2) {
                  triggerWakeWord();
                  clapCount = 0;
                }
              } else {
                clapCount = 1;
              }
              lastClapTime = now;
            }
          }
          requestAnimationFrame(detectClap);
        };
        detectClap();
      })
      .catch(err => console.error("Erreur d'accès au micro (nécessite l'autorisation) :", err));
  }
});
