import './style.css';
// Admin Dashboard v5.0 — ERP Direction EPST Kinshasa

// ==========================================
// ETAT GLOBAL (Mocked Database in LocalStorage)
// ==========================================
// DB VERSION: Increment this to force a reset on user browsers
const DB_VERSION = 41;

const defaultData = {
    version: 41,
    ecoleActive: 'Harmonie',
    institutions: {
        Harmonie: {
            finance: {
                revenus: 0,
                depenses: 0,
                fraisScolaires: [
                    { classe: '1ère Maternelle', montant: 150 }, { classe: '2ème Maternelle', montant: 150 }, { classe: '3ème Maternelle', montant: 150 },
                    { classe: '1ère Primaire', montant: 170 }, { classe: '2ème Primaire', montant: 170 }, { classe: '3ème Primaire', montant: 170 },
                    { classe: '4ème Primaire', montant: 170 }, { classe: '5ème Primaire', montant: 170 }, { classe: '6ème Primaire', montant: 170 }
                ],
                recentPayments: []
            },
            pedagogie: {
                classes: ['1ère Maternelle', '2ème Maternelle', '3ème Maternelle', '1ère Primaire', '2ème Primaire', '3ème Primaire', '4ème Primaire', '5ème Primaire', '6ème Primaire'],
                eleves: [],
                nouvellesInscriptions: []
            },
            comms: { smsEnvoyes: 0, whatsappEnvoyes: 0 }
        },
        Retrouvailles: {
            finance: {
                revenus: 0,
                depenses: 0,
                fraisScolaires: [
                    { classe: '7ème EB', montant: 190 }, { classe: '8ème EB', montant: 190 },
                    { classe: '1ère Humanités', montantTech: 200, montantNonTech: 190 },
                    { classe: '2ème Humanités', montantTech: 200, montantNonTech: 190 },
                    { classe: '3ème Humanités', montantTech: 200, montantNonTech: 190 },
                    { classe: '4ème Humanités', montantTech: 230, montantNonTech: 200 }
                ],
                recentPayments: []
            },
            pedagogie: {
                classes: ['7ème EB', '8ème EB', '1ère Humanités', '2ème Humanités', '3ème Humanités', '4ème Humanités'],
                sections: ['Technique', 'Non Technique'],
                optionsTech: ['Commerciale et Gestion', 'Secrétariat-Bureautique', 'Informatique de Gestion', 'Électricité', 'Mécanique Générale', 'Construction', 'Électronique', 'Nutrition-Alimentation', 'Puériculture', 'Coupe et Couture', 'Esthétique', 'Nursing (Soins Infirmiers)', 'Accoucheuse', 'Agriculture', 'Élevage', 'Pêche et Pisciculture'],
                optionsNonTech: ['Math-Physique', 'Chimie-Biologie', 'Latin-Philosophie', 'Histoire-Géo-Socio-Économie', 'Pédagogie Générale'],
                eleves: [],
                nouvellesInscriptions: []
            },
            comms: { smsEnvoyes: 0, whatsappEnvoyes: 0 }
        }
    },
    rh: {
        comptes: [],
        pointages: [],
        journalDirection: []
    },
    commsGlobal: { autoSmsRetard: true, autoWaRappel: true }
};
let db;
try {
    let s = localStorage.getItem('admin_db');
    db = s ? JSON.parse(s) : defaultData;
    const savedEcole = (s ? JSON.parse(s).ecoleActive : null) || localStorage.getItem('hr_current_ecole') || defaultData.ecoleActive;
    if (!db.version || db.version < DB_VERSION) { 
        db = defaultData; 
        db.ecoleActive = savedEcole;
        localStorage.setItem('admin_db', JSON.stringify(db)); 
    } else if (savedEcole) {
        db.ecoleActive = savedEcole;
    }
} catch (e) { db = defaultData; }
window.adminDb = db;
const saveDb = () => {
    window.adminDb = db;
    localStorage.setItem('admin_db', JSON.stringify(db));
};

// Purge automatique des anciens comptes fictifs de test (ex: kasombo@retrouvailles.cd, matungulu@retrouvailles.cd)
try {
    const dummyEmails = ['kasombo@retrouvailles.cd', 'matungulu@retrouvailles.cd', 'enseignant@retrouvailles.cd', 'compta@retrouvailles.cd', 'parent@retrouvailles.cd'];
    let hrUsers = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
    let cleaned = hrUsers.filter(u => !dummyEmails.includes((u.email || '').toLowerCase().trim()));
    if (cleaned.length !== hrUsers.length) {
        localStorage.setItem('hr_users_db_v2', JSON.stringify(cleaned));
    }
} catch (e) {}

// ==========================================
// CORE APP
// ==========================================
document.addEventListener('DOMContentLoaded', () => {

    const user = JSON.parse(localStorage.getItem('hr_user'));

    // SECURITY CHECK 1: Must be authenticated
    if (!user) {
        window.location.href = '/admin-login.html';
        return;
    }

    // SECURITY CHECK 2: Strict RBAC - Super-Admin & Direction Générale ont accès au panneau global
    const isSuperAdmin = user.role === 'Super-Admin' || user.role === 'Direction Générale';

    if (!isSuperAdmin) {
        // Directeur / Préfet / DP / DE / DD / Sur École attempt
        if (['Directeur (D.P)', 'D.P', 'Directeur', 'Préfet', 'D.E', 'D.D', 'Sur École', 'Direction'].includes(user.role)) {
            alert(`⛔ ACCÈS RESTREINT — HIÉRARCHIE EPST\n\nCe panneau de contrôle global est réservé exclusivement au Super-Administrateur Général.\n\nVous êtes réorienté vers votre Espace de Direction Pédagogique.`);
            window.location.href = '/prefet-dashboard.html';
            return;
        }
        // Enseignant attempt
        if (user.role === 'Enseignant' || user.role === 'Professeur' || user.role === 'Instituteur') {
            alert(`⛔ ACCÈS REFUSÉ — SÉCURITÉ EPST\n\nUn enseignant (${user.prenom} ${user.nom}) ne peut pas accéder au système d'administration.\n\nVous êtes réorienté vers votre Espace Enseignant.`);
            window.location.href = '/teacher-dashboard.html';
            return;
        }
        // Comptable attempt
        if (user.role === 'Comptable') {
            alert(`⛔ ACCÈS REFUSÉ — SÉCURITÉ EPST\n\nVotre rôle ne vous autorise qu'à l'Espace Comptabilité.\n\nVous êtes réorienté vers votre Espace Comptabilité.`);
            window.location.href = '/compta-dashboard.html';
            return;
        }
        // Parent attempt
        if (user.role === 'Parent') {
            alert(`⛔ ACCÈS REFUSÉ — SÉCURITÉ EPST\n\nUn compte parent ne peut jamais accéder au système d'administration de l'école.\n\nVous êtes réorienté vers votre Espace Parent.`);
            window.location.href = '/parent-dashboard.html';
            return;
        }

        // Fallback for any unknown role
        alert(`⛔ ACCÈS REFUSÉ — Vous n'avez pas l'autorisation d'accéder à ce panneau.`);
        window.location.href = '/login.html';
        return;
    }

    const ui = {
        name: document.getElementById('admin-name'),
        roleBadge: document.getElementById('admin-role-badge'),
        instBadge: document.getElementById('admin-inst-badge'),
        avatar: document.getElementById('admin-avatar-box'),
        content: document.getElementById('main-content'),
        nav: document.querySelectorAll('.nav-item'),
        theme: document.getElementById('theme-toggle'),
        logout: document.getElementById('logout-btn')
    };

    const fullName = `${user.prenom || ''} ${user.nom || ''}`.trim() || 'Super Admin';
    if (ui.name) ui.name.textContent = fullName;
    
    // Fonction officielle
    const userRole = user.role || 'Super-Admin';
    if (ui.roleBadge) ui.roleBadge.textContent = userRole;

    // Institution officielle sans confusion
    let institutionText = '🏛️ C.S. Harmonie & Retrouvailles';
    if (user.ecole === 'Harmonie') institutionText = '🏫 C.S. Harmonie (Primaire)';
    else if (user.ecole === 'Retrouvailles') institutionText = '🏫 G.S. Retrouvailles (Secondaire)';
    else if (userRole === 'Direction Générale') institutionText = '🏛️ Direction Générale (Siège Central)';
    else if (userRole === 'Super-Admin') institutionText = '🏛️ Super-Administration (Multi-Écoles)';
    if (ui.instBadge) ui.instBadge.textContent = institutionText;

    // Initiales Avatar
    if (ui.avatar) {
        const pInitial = (user.prenom || 'S')[0] || '';
        const nInitial = (user.nom || 'A')[0] || '';
        ui.avatar.textContent = (pInitial + nInitial).toUpperCase() || 'SA';
    }

    // ==========================================
    // ADAPTATION SIDEBAR DIRECTION GÉNÉRALE
    // ==========================================
    if (user.role === 'Direction Générale') {
        const navTitle = document.querySelector('#sidebar-nav p');
        if (navTitle) navTitle.innerHTML = '<span class="text-amber-400 font-bold">🏛️ Direction Générale</span>';

        const dashboardNav = document.querySelector('a[data-target="dashboard"] span');
        if (dashboardNav) dashboardNav.textContent = 'Cockpit Exécutif';

        const financeNav = document.querySelector('a[data-target="finance"] span');
        if (financeNav) financeNav.textContent = 'Rapport Journalier';

        // Suppression pure et simple des modules non désirés pour la Direction Générale
        const modulesToRemove = ['gestion-comptes', 'communication', 'dossier360', 'coffrefort', 'classe-virtuelle'];
        modulesToRemove.forEach(target => {
            const el = document.querySelector(`a[data-target="${target}"]`);
            if (el) el.remove();
        });
    }

    let currentView = 'dashboard';

    const renderView = () => {
        if (!ui.content) return;
        switch (currentView) {
            case 'dashboard': renderDashboard(); break;
            case 'presence-journaliere': renderPresenceJournaliere(); break;
            case 'pedagogie': renderPedagogie(); break;
            case 'rh': renderRH(); break;
            case 'finance': renderFinance(); break;
            case 'communication': renderCommunication(); break;
            case 'coffrefort': renderCoffreFort(); break;
            case 'suivi-direction': renderSuiviDirection(); break;
            case 'dossier360': renderDossier360(); break;
            case 'gestion-comptes': renderGestionComptes(); break;
            case 'classe-virtuelle': renderClasseVirtuelle(); break;
            case 'bibliotheque': if(window._adminBiblioView) { window._adminBiblioView(); } else { renderBibliotheque(); } break;
            default: renderDashboard();
        }
        if (window.lucide) lucide.createIcons();
    };

    window.switchAdminView = function(viewName, event) {
        if (event) {
            event.preventDefault();
            if (event.stopPropagation) event.stopPropagation();
        }
        currentView = viewName;
        document.querySelectorAll('.nav-item').forEach(n => {
            if (n.dataset && n.dataset.target === viewName) {
                n.classList.add('active');
            } else {
                n.classList.remove('active');
            }
        });

        // Si l'admin consulte la gestion des comptes, réinitialiser le badge de notification
        if (viewName === 'gestion-comptes') {
            const b = document.getElementById('badge-comptes-signal');
            if (b) b.classList.add('hidden');
            const dot = document.getElementById('notif-signal-dot');
            if (dot) dot.classList.add('hidden');
            const badge = document.getElementById('notif-signal-badge');
            if (badge) { badge.classList.add('hidden'); badge.textContent = '0'; }
        }

        renderView();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // Navigation robuste par délégation d'événements globale
    document.addEventListener('click', (e) => {
        const navItem = e.target.closest('a[data-target]');
        if (navItem) {
            const target = navItem.dataset.target;
            if (target) {
                e.preventDefault();
                window.switchAdminView(target, e);
            }
        }
    });

    if (ui.theme) ui.theme.onclick = () => { document.documentElement.classList.toggle('dark'); renderView(); };
    if (ui.logout) ui.logout.onclick = () => { localStorage.removeItem('hr_user'); localStorage.removeItem('hr_token'); window.location.href = '/login.html'; };

    renderView();
    // Enregistrement global pour résister à la minification Vite/Rollup
    window._adminBiblioView = renderBibliotheque;
    window.renderBibliotheque = renderBibliotheque;
    initInstitutionalSwitcher();
    initLiveActivityFeed();

    window._adminSwitchInst = function(ecole) {
        if (!ecole) return;
        db.ecoleActive = ecole;
        saveDb();
        try {
            localStorage.setItem('hr_current_ecole', ecole);
        } catch(e) {}

        // Mettre à jour les filtres des vues filles pour isolation stricte
        window._userFilterEcole = ecole;
        window.selectedEcoleRapport = ecole;

        updateHeaderSwitcher();
        
        // Mettre à jour le badge d'institution dans le header / sidebar
        const instEl = document.getElementById('admin-inst-badge');
        if (instEl) {
            instEl.textContent = ecole === 'Harmonie' ? '🏫 C.S. Harmonie (Primaire)' : '🏫 G.S. Retrouvailles (Secondaire)';
        }

        renderView();
    };
    window.switchInstitution = window._adminSwitchInst;

    function updateHeaderSwitcher() {
        const btnH = document.getElementById('switch-harmonie');
        const btnR = document.getElementById('switch-retrouvailles');
        const activeEcole = db.ecoleActive || 'Harmonie';
        if (btnH && btnR) {
            if (activeEcole === 'Harmonie') {
                btnH.className = "px-3.5 py-1.5 rounded-lg bg-emerald-500 text-black font-black text-xs shadow-lg shadow-emerald-500/30 transition-all cursor-pointer border border-emerald-400";
                btnR.className = "px-3.5 py-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-all text-xs font-bold cursor-pointer border border-transparent";
            } else {
                btnR.className = "px-3.5 py-1.5 rounded-lg bg-purple-600 text-white font-black text-xs shadow-lg shadow-purple-600/30 transition-all cursor-pointer border border-purple-400";
                btnH.className = "px-3.5 py-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-all text-xs font-bold cursor-pointer border border-transparent";
            }
        }
    }

    function initInstitutionalSwitcher() {
        const btnH = document.getElementById('switch-harmonie');
        const btnR = document.getElementById('switch-retrouvailles');
        if (btnH) {
            btnH.onclick = (e) => { 
                if (e) { e.preventDefault(); e.stopPropagation(); }
                window._adminSwitchInst('Harmonie'); 
            };
        }
        if (btnR) {
            btnR.onclick = (e) => { 
                if (e) { e.preventDefault(); e.stopPropagation(); }
                window._adminSwitchInst('Retrouvailles'); 
            };
        }
        updateHeaderSwitcher();
    }

    // ==========================================
    // MODULE TEMPS RÉEL : LIVE FEED & SIGNAUX DES INSCRIPTIONS (NEON DB)
    // ==========================================
    let _lastKnownUsersCount = null;
    let _notifAudio = null;

    function playNotificationChime() {
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
            osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5
            gain.gain.setValueAtTime(0.2, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
            osc.start();
            osc.stop(ctx.currentTime + 0.4);
        } catch (e) {}
    }

    function showAdminSignalToast(titre, message) {
        let container = document.getElementById('admin-signal-toasts-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'admin-signal-toasts-container';
            container.className = 'fixed top-24 right-6 z-50 flex flex-col gap-3 pointer-events-none max-w-sm w-full';
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        toast.className = 'pointer-events-auto bg-[#0a192f]/95 border border-emerald-500/50 shadow-[0_15px_40px_rgba(16,185,129,0.3)] rounded-2xl p-4 text-white flex items-start gap-3 backdrop-blur-xl animate-bounce';
        toast.innerHTML = `
            <div class="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0 text-lg">
                🔔
            </div>
            <div class="flex-1 min-w-0">
                <p class="text-xs font-black uppercase tracking-wider text-emerald-400">${titre}</p>
                <p class="text-xs text-gray-200 mt-0.5 font-medium leading-relaxed">${message}</p>
                <button onclick="window.switchAdminView('gestion-comptes', event)" class="mt-2 text-[11px] font-bold text-amber-400 hover:text-amber-300 underline cursor-pointer">
                    Voir dans Gestion des Comptes →
                </button>
            </div>
            <button onclick="this.parentElement.remove()" class="text-gray-400 hover:text-white p-1 text-sm">✕</button>
        `;

        container.appendChild(toast);
        playNotificationChime();

        setTimeout(() => {
            if (toast && toast.parentElement) {
                toast.classList.remove('animate-bounce');
                toast.style.transition = 'all 0.5s ease';
                toast.style.opacity = '0';
                toast.style.transform = 'translateX(20px)';
                setTimeout(() => toast.remove(), 500);
            }
        }, 8000);
    }

    async function syncRemoteUsersWithLocal(silent = false) {
        try {
            const res = await fetch('/api/utilisateurs');
            if (!res.ok) return;
            const remoteUsers = await res.json();
            if (!Array.isArray(remoteUsers) || remoteUsers.length === 0) return;

            const dummyEmails = ['kasombo@retrouvailles.cd', 'matungulu@retrouvailles.cd', 'enseignant@retrouvailles.cd', 'compta@retrouvailles.cd', 'parent@retrouvailles.cd'];
            let localDb = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
            // Filtrer les comptes fictifs résiduels
            localDb = localDb.filter(lu => !dummyEmails.includes((lu.email || '').toLowerCase().trim()));

            let newlyAddedCount = 0;
            let lastNewUser = null;

            remoteUsers.forEach(ru => {
                const cleanEmail = (ru.email || '').toLowerCase().trim();
                if (!cleanEmail || dummyEmails.includes(cleanEmail)) return; // Ignorer les emails fictifs
                const realPwd = ru.password || ru.mot_de_passe || '123456';
                const existingIdx = localDb.findIndex(lu => (lu.email || '').toLowerCase().trim() === cleanEmail);
                if (existingIdx === -1) {
                    // Nouvel utilisateur venant du serveur distant (créé sur téléphone ou autre poste)
                    localDb.unshift({
                        id: ru.id || Date.now() + Math.floor(Math.random() * 1000),
                        nom: ru.nom,
                        prenom: ru.prenom || '',
                        email: cleanEmail,
                        role: ru.role || 'Enseignant',
                        ecole: ru.ecole || 'Retrouvailles',
                        phone: ru.telephone || '',
                        password: realPwd,
                        statut: ru.statut || 'Actif',
                        autre_poste: ru.autre_poste || '',
                        courses: ru.courses || '',
                        created_at: ru.created_at || new Date().toISOString(),
                        faceDescriptor: null,
                        biometric: false
                    });
                    newlyAddedCount++;
                    lastNewUser = ru;
                } else {
                    // Mettre à jour les champs y compris l'ID serveur et l'école
                    if (ru.id) localDb[existingIdx].id = ru.id;
                    localDb[existingIdx].role = ru.role || localDb[existingIdx].role;
                    localDb[existingIdx].ecole = ru.ecole || localDb[existingIdx].ecole;
                    localDb[existingIdx].nom = ru.nom || localDb[existingIdx].nom;
                    localDb[existingIdx].prenom = ru.prenom || localDb[existingIdx].prenom;
                    if (ru.telephone) localDb[existingIdx].phone = ru.telephone;
                    if (ru.password || ru.mot_de_passe) localDb[existingIdx].password = ru.password || ru.mot_de_passe;
                    if (ru.statut) localDb[existingIdx].statut = ru.statut;
                    if (ru.autre_poste) localDb[existingIdx].autre_poste = ru.autre_poste;
                    if (ru.courses) localDb[existingIdx].courses = ru.courses;
                }
            });

            localStorage.setItem('hr_users_db_v2', JSON.stringify(localDb));

            // Synchroniser également db.rh.comptes avec les vrais utilisateurs
            if (db && db.rh) {
                db.rh.comptes = localDb.map(u => ({
                    id: u.id,
                    nom: u.nom || '',
                    prenom: u.prenom || '',
                    role: u.role || 'Personnel',
                    statut: u.statut || 'Actif',
                    ecole: u.ecole || 'Retrouvailles',
                    email: u.email || '',
                    classes: u.classes || [],
                    login: u.login || ((u.prenom && u.nom) ? (u.prenom[0] + '.' + u.nom).toUpperCase() : (u.email || '').split('@')[0])
                }));
                saveDb();
            }

            if (!silent && newlyAddedCount > 0 && lastNewUser) {
                // Allumer le badge visuel sur Gestion des Comptes
                const b = document.getElementById('badge-comptes-signal');
                if (b) {
                    b.classList.remove('hidden');
                    b.textContent = `+${newlyAddedCount} Nouveau${newlyAddedCount > 1 ? 'x' : ''}`;
                }

                // Allumer la cloche de notification
                const dot = document.getElementById('notif-signal-dot');
                if (dot) dot.classList.remove('hidden');
                const badge = document.getElementById('notif-signal-badge');
                if (badge) {
                    badge.classList.remove('hidden');
                    badge.textContent = `${newlyAddedCount}`;
                }

                const cumulInfo = (lastNewUser.autre_poste && lastNewUser.autre_poste !== 'Non (Poste unique)' && lastNewUser.autre_poste !== 'Non') ? ` — Cumul : ${lastNewUser.autre_poste}` : '';
                showAdminSignalToast(
                    "Nouveau Compte Enregistré !",
                    `${lastNewUser.prenom || ''} ${lastNewUser.nom} s'est inscrit en tant que [${lastNewUser.role}] (${lastNewUser.ecole || 'Harmonie & Retrouvailles'})${cumulInfo}.`
                );

                // Si l'administrateur a actuellement la vue 'gestion-comptes' sous les yeux, re-rendre immédiatement
                if (currentView === 'gestion-comptes') {
                    renderGestionComptes(true);
                }
            }

            _lastKnownUsersCount = localDb.length;
        } catch (e) {
            console.debug('Sync utilisateurs Neon:', e);
        }
    }

    async function refreshLiveActivityFeed() {
        const feedContainer = document.getElementById('live-feed');
        if (!feedContainer) return;

        try {
            const res = await fetch('/api/utilisateurs?feed=1');
            if (!res.ok) return;
            const items = await res.json();
            if (!Array.isArray(items) || items.length === 0) {
                feedContainer.innerHTML = `
                    <div class="text-[11px] text-gray-500 py-3 text-center italic">
                        Aucune activité récente.
                    </div>
                `;
                return;
            }

            let html = '';
            items.slice(0, 8).forEach(item => {
                let badgeBg = 'bg-blue-500/20 text-blue-400 border-blue-500/30';
                let icon = '👤';
                if (item.type === 'NOUVEAU_COMPTE') {
                    badgeBg = 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
                    icon = item.role && item.role.includes('Directeur') ? '👔' : '✨';
                }

                const timeStr = item.created_at ? new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Maintenant';

                html += `
                    <div class="p-2.5 rounded-xl bg-white/5 border border-white/5 hover:border-emerald-500/30 transition flex items-start gap-2.5">
                        <div class="w-7 h-7 rounded-lg ${badgeBg} border flex items-center justify-center shrink-0 text-xs">
                            ${icon}
                        </div>
                        <div class="flex-1 min-w-0">
                            <div class="flex items-center justify-between gap-1">
                                <span class="text-[10px] font-black uppercase text-emerald-400 truncate">${item.role || 'Compte'}</span>
                                <span class="text-[9px] text-gray-400 font-mono shrink-0">${timeStr}</span>
                            </div>
                            <p class="text-xs font-bold text-white truncate mt-0.5">${item.auteur || item.titre}</p>
                            <p class="text-[10px] text-gray-400 truncate">${item.ecole || 'Harmonie & Retrouvailles'}</p>
                        </div>
                    </div>
                `;
            });

            feedContainer.innerHTML = html;
        } catch (e) {
            console.debug('Erreur live feed:', e);
        }
    }

    function initLiveActivityFeed() {
        // 1ère synchronisation immédiate au chargement du dashboard
        syncRemoteUsersWithLocal(true);
        refreshLiveActivityFeed();

        // Polling temps réel toutes les 10 secondes pour détecter les inscriptions mobiles
        setInterval(() => {
            syncRemoteUsersWithLocal(false);
            refreshLiveActivityFeed();
        }, 10000);
    }
    window.refreshRemoteUsers = () => syncRemoteUsersWithLocal(false);

    // ==========================================
    // RENDER: DIRECTION GÉNÉRALE COCKPIT
    // ==========================================
    function renderDirectionGeneraleCockpit() {
        const isHarmonie = db.ecoleActive === 'Harmonie';
        const activeInstName = isHarmonie ? 'C.S. Harmonie' : 'G.S. Retrouvailles';
        const activeInstType = isHarmonie ? 'Primaire & Maternelle' : 'Secondaire & Humanités';
        const inst = isHarmonie ? db.institutions['Harmonie'] : db.institutions['Retrouvailles'];
        const allPt = db.rh.pointages.filter(p => p.ecole === db.ecoleActive);
        const pct = allPt.length > 0 ? Math.round((allPt.filter(p => p.statut === 'Présent').length / allPt.length) * 100) : 0;
        const totalElev = inst.pedagogie.eleves.length;
        const totalClasses = inst.pedagogie.classes.length;
        const localHrUsers = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
        const totalComptes = localHrUsers.filter(u => u.ecole === db.ecoleActive || u.ecole === 'Harmonie-Retrouvailles').length || db.rh.comptes.filter(c => c.ecole === db.ecoleActive).length;
        const today = new Date().toLocaleDateString('fr-FR', { weekday:'long', day:'numeric', month:'long', year:'numeric'});

        ui.content.innerHTML = `
            <div class="mb-8 flex flex-col md:flex-row justify-between items-start gap-4">
                <div>
                    <div class="flex items-center gap-3 mb-2">
                        <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-600 flex items-center justify-center shadow-lg shadow-amber-500/30">
                            <i data-lucide="landmark" class="w-5 h-5 text-gray-950"></i>
                        </div>
                        <div>
                            <h2 class="text-2xl font-black text-white uppercase tracking-tight">Cockpit Direction Générale</h2>
                            <p class="text-[11px] text-amber-300/80 uppercase tracking-widest font-bold">Supervision Exécutive — ${activeInstName} (${activeInstType})</p>
                        </div>
                    </div>
                    <p class="text-xs text-gray-400 uppercase tracking-widest">${activeInstName} — ${today}</p>
                </div>
                <div class="flex items-center gap-2 px-4 py-2.5 ${isHarmonie ? 'bg-emerald-500/10 border border-emerald-500/30' : 'bg-purple-500/10 border border-purple-500/30'} rounded-xl">
                    <span class="w-2 h-2 rounded-full ${isHarmonie ? 'bg-emerald-400' : 'bg-purple-400'} animate-pulse"></span>
                    <span class="text-xs font-black ${isHarmonie ? 'text-emerald-400' : 'text-purple-400'} uppercase tracking-widest">Établissement Actif : ${activeInstName}</span>
                </div>
            </div>

            <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div class="glass-panel p-5 rounded-2xl border border-blue-500/30 bg-blue-500/5 flex flex-col gap-2">
                    <div class="flex items-center gap-2"><i data-lucide="users" class="w-5 h-5 text-blue-400"></i><span class="text-[10px] font-black text-blue-400 uppercase tracking-widest">Total Élèves</span></div>
                    <h3 class="text-2xl font-black text-white">${totalElev}</h3>
                    <span class="text-[10px] text-gray-400">Inscrits à ${activeInstName}</span>
                </div>
                <div class="glass-panel p-5 rounded-2xl border border-cyan-500/30 bg-cyan-500/5 flex flex-col gap-2">
                    <div class="flex items-center gap-2"><i data-lucide="user-check" class="w-5 h-5 text-cyan-400"></i><span class="text-[10px] font-black text-cyan-400 uppercase tracking-widest">Taux Présence</span></div>
                    <h3 class="text-2xl font-black ${pct >= 75 ? 'text-emerald-400' : pct >= 50 ? 'text-amber-400' : 'text-rose-400'}">${pct}%</h3>
                    <span class="text-[10px] text-gray-400">Assiduité ${activeInstName}</span>
                </div>
                <div class="glass-panel p-5 rounded-2xl border border-purple-500/20 bg-purple-500/5 flex flex-col gap-2">
                    <div class="flex items-center gap-2"><i data-lucide="layout-grid" class="w-5 h-5 text-purple-400"></i><span class="text-[10px] font-black text-purple-400 uppercase tracking-widest">Classes Actives</span></div>
                    <h3 class="text-2xl font-black text-white">${totalClasses}</h3>
                    <span class="text-[10px] text-gray-400">${activeInstName}</span>
                </div>
                <div class="glass-panel p-5 rounded-2xl border border-amber-500/20 bg-amber-500/5 flex flex-col gap-2">
                    <div class="flex items-center gap-2"><i data-lucide="briefcase" class="w-5 h-5 text-amber-400"></i><span class="text-[10px] font-black text-amber-400 uppercase tracking-widest">Personnel</span></div>
                    <h3 class="text-2xl font-black text-white">${totalComptes}</h3>
                    <span class="text-[10px] text-gray-400">Affectés à ${activeInstName}</span>
                </div>
            </div>

            <div class="grid grid-cols-1 gap-5 mb-6">
                ${db.ecoleActive === 'Harmonie' ? `
                <div class="glass-panel rounded-3xl border border-emerald-500/30 bg-gradient-to-b from-emerald-500/5 to-transparent overflow-hidden">
                    <div class="flex items-center gap-3 px-6 py-4 border-b border-white/10">
                        <div class="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center text-xl">🏫</div>
                        <div><h3 class="font-black text-white text-base">C.S. Harmonie</h3><p class="text-[10px] text-emerald-400 uppercase tracking-widest font-bold">Primaire & Maternelle</p></div>
                        <div class="ml-auto flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/15 border border-emerald-500/30 rounded-lg">
                            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                            <span class="text-[10px] font-black text-emerald-300 uppercase">Établissement Actif</span>
                        </div>
                    </div>
                    <div class="p-6 grid grid-cols-3 gap-4">
                        <div><p class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Présence</p><p class="text-lg font-black ${pct >= 75 ? 'text-emerald-400' : pct >= 50 ? 'text-amber-400' : 'text-rose-400'}">${pct}%</p></div>
                        <div><p class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Élèves</p><p class="text-lg font-black text-blue-400">${totalElev}</p></div>
                        <div><p class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Classes</p><p class="text-lg font-black text-purple-400">${totalClasses}</p></div>
                    </div>
                    <div class="px-6 pb-5 flex gap-2">
                        <a href="/prefet-dashboard.html?view=harmonie" class="flex-1 py-2.5 bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 text-xs font-black uppercase tracking-wider rounded-xl text-center transition">🔍 Superviser C.S. Harmonie</a>
                    </div>
                </div>` : ''}
                ${db.ecoleActive === 'Retrouvailles' ? `
                <div class="glass-panel rounded-3xl border border-purple-500/30 bg-gradient-to-b from-purple-500/5 to-transparent overflow-hidden">
                    <div class="flex items-center gap-3 px-6 py-4 border-b border-white/10">
                        <div class="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center text-xl">🎓</div>
                        <div><h3 class="font-black text-white text-base">G.S. Retrouvailles</h3><p class="text-[10px] text-purple-400 uppercase tracking-widest font-bold">Humanités & Secondaire</p></div>
                        <div class="ml-auto flex items-center gap-1.5 px-3 py-1.5 bg-purple-500/15 border border-purple-500/30 rounded-lg">
                            <span class="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse"></span>
                            <span class="text-[10px] font-black text-purple-300 uppercase">Établissement Actif</span>
                        </div>
                    </div>
                    <div class="p-6 grid grid-cols-3 gap-4">
                        <div><p class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Présence</p><p class="text-lg font-black ${pct >= 75 ? 'text-emerald-400' : pct >= 50 ? 'text-amber-400' : 'text-rose-400'}">${pct}%</p></div>
                        <div><p class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Élèves</p><p class="text-lg font-black text-blue-400">${totalElev}</p></div>
                        <div><p class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Classes</p><p class="text-lg font-black text-purple-400">${totalClasses}</p></div>
                    </div>
                    <div class="px-6 pb-5 flex gap-2">
                        <a href="/prefet-dashboard.html?view=retrouvailles" class="flex-1 py-2.5 bg-purple-500/15 hover:bg-purple-500/30 border border-purple-500/30 text-purple-300 text-xs font-black uppercase tracking-wider rounded-xl text-center transition">🔍 Superviser G.S. Retrouvailles</a>
                    </div>
                </div>` : ''}
            </div>

            <div class="glass-panel p-6 rounded-3xl border border-amber-500/20 bg-gradient-to-r from-amber-500/5 to-transparent mb-6">
                <h3 class="font-black text-sm uppercase tracking-widest text-amber-300 mb-4 flex items-center gap-2">
                    <i data-lucide="zap" class="w-4 h-4 text-amber-400"></i> Accès Rapide — Immersion Directe
                </h3>
                <div class="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <a href="/prefet-dashboard.html?view=harmonie" class="flex flex-col items-center gap-2 p-4 bg-white/5 hover:bg-emerald-500/15 border border-white/10 hover:border-emerald-500/40 rounded-2xl transition group">
                        <span class="text-2xl">🏫</span><span class="text-[10px] font-black text-gray-300 group-hover:text-emerald-300 uppercase tracking-wider text-center">Direction Harmonie</span>
                    </a>
                    <a href="/prefet-dashboard.html?view=retrouvailles" class="flex flex-col items-center gap-2 p-4 bg-white/5 hover:bg-purple-500/15 border border-white/10 hover:border-purple-500/40 rounded-2xl transition group">
                        <span class="text-2xl">🎓</span><span class="text-[10px] font-black text-gray-300 group-hover:text-purple-300 uppercase tracking-wider text-center">Direction Retrouvailles</span>
                    </a>
                    <a href="#" data-target="bibliotheque" class="nav-item flex flex-col items-center gap-2 p-4 bg-white/5 hover:bg-indigo-500/15 border border-white/10 hover:border-indigo-500/40 rounded-2xl transition group">
                        <span class="text-2xl">📚</span><span class="text-[10px] font-black text-gray-300 group-hover:text-indigo-300 uppercase tracking-wider text-center">Bibliothèque Virtuelle</span>
                    </a>
                    <button type="button" onclick="openSupervisionEnseignantsModal(event)" class="flex flex-col items-center gap-2 p-4 bg-white/5 hover:bg-blue-500/15 border border-white/10 hover:border-blue-500/40 rounded-2xl transition group cursor-pointer">
                        <span class="text-2xl">👨‍🏫</span><span class="text-[10px] font-black text-gray-300 group-hover:text-blue-300 uppercase tracking-wider text-center">Corps Enseignant</span>
                    </button>
                    <a href="/pointage.html" class="flex flex-col items-center gap-2 p-4 bg-white/5 hover:bg-cyan-500/15 border border-white/10 hover:border-cyan-500/40 rounded-2xl transition group">
                        <span class="text-2xl">⏱️</span><span class="text-[10px] font-black text-gray-300 group-hover:text-cyan-300 uppercase tracking-wider text-center">Borne Biométrique</span>
                    </a>
                </div>
            </div>

            <div class="glass-panel p-6 rounded-3xl border border-white/10">
                <h3 class="font-black text-sm uppercase tracking-widest text-gray-300 mb-4 flex items-center gap-2">
                    <i data-lucide="activity" class="w-4 h-4 text-blue-400"></i> Journal d'Activités — ${activeInstName}
                </h3>
                <div class="space-y-3 max-h-64 overflow-y-auto pr-1">
                    ${[...db.rh.journalDirection].filter(j => !j.ecole || j.ecole === db.ecoleActive).sort((a,b) => b.date > a.date ? 1 : -1).slice(0, 8).map(j => `
                        <div class="flex items-start gap-3 p-3 bg-white/5 border border-white/5 rounded-xl hover:bg-white/10 transition">
                            <div class="w-7 h-7 rounded-full ${j.ecole === 'Retrouvailles' ? 'bg-purple-500/20 text-purple-400' : 'bg-emerald-500/20 text-emerald-400'} flex items-center justify-center text-[10px] font-black shrink-0">${j.ecole === 'Retrouvailles' ? '🎓' : '🏫'}</div>
                            <div class="min-w-0 flex-1">
                                <div class="flex items-center justify-between gap-2">
                                    <p class="text-xs font-bold text-white truncate">${j.action}</p>
                                    <span class="text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-wider shrink-0 ${j.ecole === 'Retrouvailles' ? 'bg-purple-500/20 text-purple-300' : 'bg-emerald-500/20 text-emerald-300'}">${j.ecole}</span>
                                </div>
                                <p class="text-[10px] text-gray-400 mt-0.5">${j.detail}</p>
                                <p class="text-[9px] text-gray-500 mt-0.5 font-mono">${j.heure} — ${j.date}</p>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
        if (window.lucide) lucide.createIcons();
    }

    // ==========================================
    // RENDER: DASHBOARD
    // ==========================================
    function renderDashboard() {
        // Cockpit exécutif dédié pour Direction Générale
        if (user.role === 'Direction Générale') {
            renderDirectionGeneraleCockpit();
            return;
        }
        const inst = db.institutions[db.ecoleActive];
        const livePts = getLivePointages(db.ecoleActive);
        const allPointages = (livePts && livePts.length > 0) ? livePts : db.rh.pointages.filter(p => p.ecole === db.ecoleActive);
        const presenceRate = allPointages.length > 0 ? Math.round((allPointages.filter(p => p.statut === 'Présent' || p.statut === 'Terminé').length / allPointages.length) * 100) : 0;
        const solde = inst.finance.revenus - inst.finance.depenses;
        const today = new Date().toLocaleDateString('fr-FR', { weekday:'long', day:'numeric', month:'long', year:'numeric'});
        const isGS = db.ecoleActive === 'Retrouvailles';

        const retardsList = allPointages.filter(p => p.statut === 'Retard');
        const retardsCount = retardsList.length;
        const presentsCount = allPointages.filter(p => p.statut === 'Présent' || p.statut === 'Terminé').length;
        const absentsCount = allPointages.filter(p => p.statut === 'Absent').length;

        ui.content.innerHTML = `
            <div class="mb-8 flex justify-between items-start">
                <div>
                    <h2 class="text-3xl font-black dark:text-white uppercase tracking-tight">Tableau de Bord ERP</h2>
                    <p class="text-xs text-gray-400 mt-1 uppercase tracking-widest font-bold">${db.ecoleActive === 'Harmonie' ? '🏫 C.S. Harmonie (Maternelle & Primaire)' : '🎓 G.S. Retrouvailles (EB & Humanités)'} — ${today}</p>
                </div>
                <div class="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
                    <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    <span class="text-xs font-black text-emerald-400 uppercase tracking-widest">Système Opérationnel</span>
                </div>
            </div>

            <!-- KPI Grid -->
            <div id="widgets" class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                ${createKPI('Recettes Totales', `$${inst.finance.revenus.toLocaleString()}`, 'trending-up', 'text-emerald-500', 'bg-emerald-500/10')}
                ${createKPI('Dépenses', `$${inst.finance.depenses.toLocaleString()}`, 'trending-down', 'text-red-400', 'bg-red-500/10')}
                ${createKPI('Solde Net', `$${solde.toLocaleString()}`, 'wallet', 'text-amber-400', 'bg-amber-500/10')}
                ${createKPI('Effectif Inscrits', inst.pedagogie.eleves.length, 'users', 'text-blue-400', 'bg-blue-500/10')}
            </div>

            <!-- Secondary KPIs with Highlighted Late Metric -->
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <div class="glass-panel p-5 rounded-2xl border border-white/10 flex items-center gap-4">
                    <div class="w-12 h-12 rounded-xl bg-cyan-500/10 flex items-center justify-center"><i data-lucide="user-check" class="w-6 h-6 text-cyan-400"></i></div>
                    <div><p class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Taux Présence</p><h4 class="text-2xl font-black text-white">${presenceRate}%</h4></div>
                </div>
                <div class="glass-panel p-5 rounded-2xl border border-amber-500/30 bg-amber-500/5 flex items-center gap-4 relative overflow-hidden">
                    <div class="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center"><i data-lucide="clock-alert" class="w-6 h-6 text-amber-400 animate-pulse"></i></div>
                    <div>
                        <p class="text-[10px] font-black text-amber-400 uppercase tracking-widest">Nombre de Retards</p>
                        <h4 class="text-2xl font-black text-amber-400">${retardsCount} <span class="text-xs font-normal text-gray-400">agent(s)</span></h4>
                    </div>
                    ${retardsCount > 0 ? '<span class="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping"></span>' : ''}
                </div>
                <div class="glass-panel p-5 rounded-2xl border border-rose-500/20 bg-rose-500/5 flex items-center gap-4">
                    <div class="w-12 h-12 rounded-xl bg-rose-500/10 flex items-center justify-center"><i data-lucide="user-x" class="w-6 h-6 text-rose-400"></i></div>
                    <div><p class="text-[10px] font-black text-rose-400 uppercase tracking-widest">Absences</p><h4 class="text-2xl font-black text-white">${absentsCount}</h4></div>
                </div>
                <div class="glass-panel p-5 rounded-2xl border border-white/10 flex items-center gap-4">
                    <div class="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center"><i data-lucide="school" class="w-6 h-6 text-purple-400"></i></div>
                    <div><p class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Classes Actives</p><h4 class="text-2xl font-black text-white">${inst.pedagogie.classes.length}</h4></div>
                </div>
            </div>

            <!-- Charts + Activity Feed -->
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
                <div class="lg:col-span-2 glass-panel p-6 rounded-3xl shadow-xl border border-white/10">
                    <h3 class="font-black text-sm uppercase tracking-widest text-gray-300 mb-4">Évolution Financière ${new Date().getFullYear()}</h3>
                    <div id="chartRev" class="h-64"></div>
                </div>
                <div class="glass-panel p-6 rounded-3xl shadow-xl border border-white/10">
                    <h3 class="font-black text-sm uppercase tracking-widest text-gray-300 mb-4">Répartition des Élèves</h3>
                    <div id="chartPed" class="h-64"></div>
                </div>
            </div>

            <!-- RAPPORT DE PRÉSENCE JOURNALIÈRE DU SUPER-ADMIN (PRO) -->
            <div class="glass-panel p-8 rounded-3xl shadow-2xl border border-emerald-500/30 bg-gradient-to-b from-[#0A192F]/90 to-[#112240]/80 mb-8 relative overflow-hidden">
                <div class="absolute -right-20 -top-20 w-60 h-60 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
                
                <div class="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6 pb-6 border-b border-white/10">
                    <div class="flex items-center gap-4">
                        <div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
                            <i data-lucide="scan-face" class="w-7 h-7"></i>
                        </div>
                        <div>
                            <div class="flex items-center gap-2">
                                <h3 class="text-xl font-black text-white uppercase tracking-tight">Rapport de Présence Journalière</h3>
                                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 animate-pulse">Live IA</span>
                            </div>
                            <p class="text-xs text-gray-400 mt-0.5">Registre officiel certifié par Reconnaissance Faciale & Biométrie • ${today}</p>
                        </div>
                    </div>
                    
                    <div class="flex flex-wrap items-center gap-3">
                        <button onclick="window.openPresenceScanner ? window.openPresenceScanner() : alert('Module scanner en cours')" 
                            class="px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-gray-950 font-black rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition-all hover:scale-105">
                            <i data-lucide="camera" class="w-4 h-4"></i> Scanner Présence
                        </button>
                        <button onclick="printDailyPresenceReport('${db.ecoleActive}')" 
                            class="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl text-xs flex items-center gap-2 border border-white/10 transition">
                            <i data-lucide="printer" class="w-4 h-4 text-emerald-400"></i> Imprimer Rapport Officiel
                        </button>
                        <button onclick="exportPresenceCSV('${db.ecoleActive}')" 
                            class="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-gray-300 font-bold rounded-xl text-xs flex items-center gap-2 border border-white/5 transition">
                            <i data-lucide="download" class="w-4 h-4 text-cyan-400"></i> Exporter CSV
                        </button>
                    </div>
                </div>

                <!-- ALERTE RETARDATAIRES DU JOUR (SI > 0) -->
                ${retardsCount > 0 ? `
                    <div class="p-4 bg-amber-500/15 border border-amber-500/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 animate-fade-in">
                        <div class="flex items-center gap-3">
                            <div class="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                                <i data-lucide="alert-triangle" class="w-5 h-5"></i>
                            </div>
                            <div>
                                <h5 class="text-sm font-black text-amber-400 uppercase tracking-wide">
                                    Attention : ${retardsCount} Retard${retardsCount > 1 ? 's' : ''} Détecté${retardsCount > 1 ? 's' : ''} ce matin
                                </h5>
                                <p class="text-xs text-gray-300 mt-0.5">
                                    ${retardsList.map(r => `<strong>${r.nom}</strong> (${r.arrivee}${r.retardMin ? ` +${r.retardMin}m` : ''})`).join(', ')}
                                </p>
                            </div>
                        </div>
                        <button onclick="alert('Notification SMS de rappel envoyée à tous les retardataires du jour (${retardsCount} agents)')" 
                            class="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-gray-950 font-black rounded-xl text-xs flex items-center gap-1.5 shrink-0 transition">
                            <i data-lucide="send" class="w-3.5 h-3.5"></i> Alerter par SMS
                        </button>
                    </div>
                ` : ''}

                <!-- Live Presence Summary Metrics -->
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
                    <div class="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                        <div>
                            <p class="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Présents (Pointés)</p>
                            <h4 class="text-2xl font-black text-white mt-1">${presentsCount}</h4>
                        </div>
                        <div class="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-400 font-black text-xs">
                            ${allPointages.length > 0 ? Math.round((presentsCount / allPointages.length) * 100) : 0}%
                        </div>
                    </div>
                    <div class="p-4 rounded-2xl bg-amber-500/20 border-2 border-amber-500/50 flex items-center justify-between shadow-lg shadow-amber-500/10">
                        <div>
                            <p class="text-[10px] font-black text-amber-300 uppercase tracking-widest">Nombre de Retards</p>
                            <h4 class="text-3xl font-black text-amber-400 mt-1">${retardsCount}</h4>
                        </div>
                        <div class="w-10 h-10 rounded-xl bg-amber-500/30 flex items-center justify-center text-amber-300 font-black">
                            <i data-lucide="clock" class="w-5 h-5"></i>
                        </div>
                    </div>
                    <div class="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-between">
                        <div>
                            <p class="text-[10px] font-black text-rose-400 uppercase tracking-widest">Absents</p>
                            <h4 class="text-2xl font-black text-white mt-1">${absentsCount}</h4>
                        </div>
                        <div class="w-10 h-10 rounded-xl bg-rose-500/20 flex items-center justify-center text-rose-400">
                            <i data-lucide="user-x" class="w-5 h-5"></i>
                        </div>
                    </div>
                    <div class="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-between">
                        <div>
                            <p class="text-[10px] font-black text-blue-400 uppercase tracking-widest">Effectif Total</p>
                            <h4 class="text-2xl font-black text-white mt-1">${allPointages.length}</h4>
                        </div>
                        <div class="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-400">
                            <i data-lucide="users" class="w-5 h-5"></i>
                        </div>
                    </div>
                </div>

                <!-- Table of Today's Presence Records -->
                <div class="overflow-x-auto rounded-2xl border border-white/5 bg-black/20">
                    <table class="w-full text-left" id="dashboard-presence-table">
                        <thead class="text-[10px] text-gray-400 uppercase font-black tracking-widest border-b border-white/10 bg-white/5">
                            <tr>
                                <th class="py-3.5 px-4">Agent / Personnel</th>
                                <th class="py-3.5 px-4">Fonction / Rôle</th>
                                <th class="py-3.5 px-4">Heure d'Arrivée</th>
                                <th class="py-3.5 px-4">Méthode de Scan</th>
                                <th class="py-3.5 px-4">Statut d'Assiduité</th>
                                <th class="py-3.5 px-4 text-right">Action Direction</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-white/5 text-sm">
                            ${allPointages.length === 0 ? `
                                <tr>
                                    <td colspan="6" class="text-center py-8 text-gray-400 text-xs italic">
                                        Aucun pointage enregistré pour le moment aujourd'hui.
                                    </td>
                                </tr>
                            ` : allPointages.map(p => {
                                const isLate = p.statut === 'Retard';
                                const isAbsent = p.statut === 'Absent';
                                const statusClass = isAbsent 
                                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' 
                                    : (isLate 
                                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' 
                                        : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30');
                                const roleColorsMap = {
                                    'Direction': 'bg-amber-500/20 text-amber-300 border border-amber-500/30',
                                    'Directeur Général': 'bg-amber-500/20 text-amber-300 border border-amber-500/30',
                                    'Enseignant': 'bg-blue-500/20 text-blue-300 border border-blue-500/30',
                                    'Préfet': 'bg-purple-500/20 text-purple-300 border border-purple-500/30',
                                    'Comptable': 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                };
                                const roleBadge = roleColorsMap[p.role] || 'bg-gray-500/20 text-gray-300 border border-gray-500/30';
                                
                                return `
                                    <tr class="hover:bg-white/5 transition-colors ${isLate ? 'bg-amber-500/5' : ''}">
                                        <td class="py-3 px-4">
                                            <div class="flex items-center gap-3">
                                                <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-800 text-white flex items-center justify-center font-black text-xs shadow-inner">
                                                    ${p.nom.split(' ').map(n=>n[0]).join('').slice(0,2)}
                                                </div>
                                                <div>
                                                    <p class="font-bold text-white leading-tight">${p.nom}</p>
                                                    <p class="text-[10px] text-gray-400">${db.ecoleActive}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td class="py-3 px-4">
                                            <span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${roleBadge}">
                                                ${p.role || 'Personnel'}
                                            </span>
                                        </td>
                                        <td class="py-3 px-4 font-mono font-bold ${isAbsent ? 'text-gray-500' : isLate ? 'text-amber-400' : 'text-emerald-300'}">
                                            <div class="flex items-center gap-1.5">
                                                <i data-lucide="${isLate ? 'clock-alert' : 'clock'}" class="w-3.5 h-3.5 ${isLate ? 'text-amber-400' : 'text-gray-400'}"></i>
                                                ${p.arrivee || '—'}
                                                ${isLate && p.retardMin ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 font-bold">+${p.retardMin}m</span>` : ''}
                                            </div>
                                        </td>
                                        <td class="py-3 px-4">
                                            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/5 border border-white/10 text-cyan-300">
                                                <i data-lucide="scan-face" class="w-3 h-3 text-cyan-400"></i> Facial IA
                                            </span>
                                        </td>
                                        <td class="py-3 px-4">
                                            <span class="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wide inline-flex items-center gap-1.5 ${statusClass}">
                                                <span class="w-1.5 h-1.5 rounded-full ${isAbsent ? 'bg-rose-400' : isLate ? 'bg-amber-400' : 'bg-emerald-400'}"></span>
                                                ${p.statut}
                                            </span>
                                        </td>
                                        <td class="py-3 px-4 text-right">
                                            <button onclick="alert('Pointage de ${p.nom} : Arrivée à ${p.arrivee} (${p.statut})')" 
                                                class="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-bold text-gray-300 hover:text-white border border-white/10 transition">
                                                Détails
                                            </button>
                                        </td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- EPST-Specific: Classes Scolarité Overview -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div class="glass-panel p-6 rounded-2xl border border-white/10">
                    <h3 class="font-black text-sm uppercase tracking-widest text-gray-300 mb-4 flex items-center gap-2"><i data-lucide="book-open" class="w-4 h-4 text-amber-400"></i> Grille des Frais EPST</h3>
                    <div class="space-y-2 max-h-60 overflow-y-auto pr-1">
                        ${inst.finance.fraisScolaires.map(f => `
                            <div class="flex justify-between items-center p-3 bg-white/5 border border-white/5 rounded-xl hover:bg-white/10 transition">
                                <span class="text-xs font-bold text-gray-300">${f.classe}</span>
                                <span class="text-sm font-black text-amber-400">${f.montant !== undefined ? '$' + f.montant : '$' + f.montantNonTech + ' / $' + f.montantTech}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
                <div class="glass-panel p-6 rounded-2xl border border-white/10">
                    <h3 class="font-black text-sm uppercase tracking-widest text-gray-300 mb-4 flex items-center gap-2"><i data-lucide="activity" class="w-4 h-4 text-blue-400"></i> Dernières Activités</h3>
                    <div class="space-y-3 max-h-60 overflow-y-auto pr-1">
                        ${db.rh.journalDirection.filter(j => j.ecole === db.ecoleActive).slice(0, 5).map(j => `
                            <div class="flex items-start gap-3 p-3 bg-white/5 border border-white/5 rounded-xl">
                                <div class="w-7 h-7 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center text-[10px] font-black shrink-0">${j.auteur[0]}</div>
                                <div class="min-w-0">
                                    <p class="text-xs font-bold text-white truncate">${j.action}</p>
                                    <p class="text-[10px] text-gray-400 mt-0.5">${j.detail}</p>
                                    <p class="text-[9px] text-gray-500 mt-0.5 font-mono">${j.heure} — ${j.date}</p>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
        setTimeout(initDashboardCharts, 100);
        if (window.dragula) dragula([document.getElementById('widgets')]);
    }

    // ==========================================
    // RENDER: FINANCE (DUAL GATEWAY)
    // ==========================================
    function renderFinance() {
        // Redirection vers le module Rapport Journalier Officiel
        renderRapportJournalierOfficiel();
    }

    // Helper: Base de données des Rapports Journaliers avec Synchronisation Neon BD
    function getDailyReportsDb() {
        let reports = [];
        try {
            const raw = localStorage.getItem('hr_daily_reports');
            if (raw) {
                reports = JSON.parse(raw) || [];
                // Suppression absolue des faux rapports d'essai
                reports = reports.filter(r => !r.id.startsWith('REP-HAR-20260904-') && !r.id.startsWith('REP-RET-20260904-'));
                localStorage.setItem('hr_daily_reports', JSON.stringify(reports));
            }
        } catch (e) { reports = []; }

        // Synchronisation Cloud Neon BD en arrière-plan
        if (!window._syncNeonRapports) {
            window._syncNeonRapports = true;
            fetch('/api/rapports')
                .then(r => r.ok ? r.json() : [])
                .then(cloudReports => {
                    if (Array.isArray(cloudReports) && cloudReports.length > 0) {
                        localStorage.setItem('hr_daily_reports', JSON.stringify(cloudReports));
                        if (currentView === 'finance') {
                            renderRapportJournalierOfficiel();
                        }
                    }
                })
                .catch(() => {});
        }

        return reports;
    }

    window.selectedEcoleRapport = null;

    window.switchEcoleRapport = function(ecole) {
        window.selectedEcoleRapport = ecole;
        renderRapportJournalierOfficiel();
    };

    window.resetEcoleRapportChoice = function() {
        window.selectedEcoleRapport = null;
        renderRapportJournalierOfficiel();
    };

    window.approuverRapportParSuperAdmin = async function(reportId) {
        const reports = getDailyReportsDb();
        const rep = reports.find(r => r.id === reportId);
        if (!rep) return;

        const visaNo = `VISA-SA-${rep.ecole.substring(0,3).toUpperCase()}-${Date.now().toString().slice(-4)}`;
        rep.status = 'approved';
        rep.approvedBy = {
            nom: (user && user.nom) || 'EKOTO ISOLOKE',
            prenom: (user && user.prenom) || 'CHADA',
            role: 'Super-Admin',
            approvedAt: new Date().toISOString(),
            visaNumber: visaNo
        };

        localStorage.setItem('hr_daily_reports', JSON.stringify(reports));

        // Enregistrement sécurisé dans Neon BD
        try {
            await fetch('/api/rapports', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(rep)
            });
        } catch(e) {
            console.warn('Sauvegarde cloud différée:', e);
        }

        alert(`✅ Rapport #${reportId} visé et approuvé avec succès !\n\nNuméro de Visa Officiel : ${visaNo}\nLe rapport est désormais certifié et accessible par la Direction Générale.`);
        renderRapportJournalierOfficiel();
    };

    window.demanderRevisionRapport = async function(reportId) {
        const motif = prompt("Précisez le motif de révision pour le Directeur / Préfet :");
        if (!motif) return;

        const reports = getDailyReportsDb();
        const rep = reports.find(r => r.id === reportId);
        if (!rep) return;

        rep.status = 'needs_revision';
        rep.revisionMotif = motif;
        localStorage.setItem('hr_daily_reports', JSON.stringify(reports));

        try {
            await fetch('/api/rapports', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(rep)
            });
        } catch(e) {}

        alert(`🔄 Demande de correction transmise au ${rep.auteur.role} de ${rep.ecole}.`);
        renderRapportJournalierOfficiel();
    };

    window.savePromoteurDirective = async function(reportId) {
        const input = document.getElementById(`directive-promoteur-${reportId}`);
        if (!input) return;
        const text = input.value.trim();

        const reports = getDailyReportsDb();
        const rep = reports.find(r => r.id === reportId);
        if (!rep) return;

        rep.directivesPromoteur = text;
        localStorage.setItem('hr_daily_reports', JSON.stringify(reports));

        try {
            await fetch('/api/rapports', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(rep)
            });
        } catch(e) {}

        alert("💾 Directive de la Direction Générale enregistrée et scellée dans Neon BD !");
        renderRapportJournalierOfficiel();
    };


    function renderRapportJournalierOfficiel() {
        const reports = getDailyReportsDb();
        const selectedEco = window.selectedEcoleRapport;
        const isSuperAdminRole = user && user.role === 'Super-Admin';

        // Directeurs et préfets dynamiques issus de la vraie base de données
        const allRegisteredUsers = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
        const dpHarmonie = allRegisteredUsers.find(u => (u.role === 'DP' || u.role === 'Directeur' || u.role === 'Direction') && (u.ecole === 'Harmonie' || u.ecole === 'Harmonie-Retrouvailles'));
        const prefRetrouvailles = allRegisteredUsers.find(u => (u.role === 'Préfet' || u.role === 'Direction') && (u.ecole === 'Retrouvailles' || u.ecole === 'Harmonie-Retrouvailles'));
        const nomDPHarmonie = dpHarmonie ? `Directeur (D.P) ${dpHarmonie.prenom} ${dpHarmonie.nom}` : 'Directeur (D.P)';
        const nomPrefRetrouvailles = prefRetrouvailles ? `Préfet des Études ${prefRetrouvailles.prenom} ${prefRetrouvailles.nom}` : 'Préfet des Études';

        // Rapports en attente pour le Super-Admin
        const pendingReports = reports.filter(r => r.status === 'submitted');
        
        // Derniers rapports approuvés pour l'aperçu du portail
        const harRep = reports.filter(r => r.ecole === 'Harmonie' && r.status === 'approved').sort((a,b) => b.date.localeCompare(a.date))[0];
        const retRep = reports.filter(r => r.ecole === 'Retrouvailles' && r.status === 'approved').sort((a,b) => b.date.localeCompare(a.date))[0];

        // ══════════════════════════════════════════════════════════════
        // ÉTAPE 1 : CHOIX DIRECT ENTRE LES DEUX ÉCOLES
        // ══════════════════════════════════════════════════════════════
        if (!selectedEco) {
            ui.content.innerHTML = `
                <!-- En-tête Prestigieux du Choix d'Établissement -->
                <div class="mb-10 text-center max-w-3xl mx-auto">
                    <div class="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-black uppercase tracking-widest mb-3 shadow-lg shadow-amber-500/10">
                        <span>🏛️</span>
                        <span>Supervision Exécutive • Données Certifiées</span>
                    </div>
                    <h2 class="text-3xl md:text-4xl font-black text-white uppercase tracking-tight">
                        Rapports Journaliers de Direction
                    </h2>
                    <p class="text-xs text-amber-300/90 font-bold uppercase tracking-widest mt-1">
                        Gouvernance Institutionnelle • Direction Générale
                    </p>
                    <p class="text-xs text-gray-400 mt-2 max-w-xl mx-auto leading-relaxed">
                        Sélectionnez l'établissement dont vous souhaitez consulter les détails et le rapport d'activités certifié :
                    </p>
                </div>

                <!-- SECTION SUPER-ADMIN : RAPPORTS EN ATTENTE DE VISA (SI APPLICABLE) -->
                ${isSuperAdminRole && pendingReports.length > 0 ? `
                    <div class="glass-panel p-6 rounded-3xl border-2 border-amber-500/40 bg-gradient-to-r from-amber-500/15 via-yellow-500/5 to-transparent mb-10 shadow-2xl max-w-5xl mx-auto">
                        <div class="flex items-center justify-between mb-4">
                            <div class="flex items-center gap-2.5">
                                <span class="w-3 h-3 rounded-full bg-amber-400 animate-ping"></span>
                                <h3 class="text-sm font-black text-amber-300 uppercase tracking-wider">
                                    📥 Rapports Journaliers Soumis — En Attente de Votre Visa d'Approbation (${pendingReports.length})
                                </h3>
                            </div>
                            <span class="text-xs text-gray-400 font-bold">Action requise pour transmission à la Direction Générale</span>
                        </div>

                        <div class="space-y-4">
                            ${pendingReports.map(rep => `
                                <div class="p-5 rounded-2xl bg-black/40 border border-amber-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
                                    <div class="space-y-1">
                                        <div class="flex items-center gap-2">
                                            <span class="px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase ${rep.ecole === 'Harmonie' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-purple-500/20 text-purple-300 border border-purple-500/40'}">${rep.ecole}</span>
                                            <strong class="text-white text-xs">Rapport du ${rep.date}</strong>
                                            <span class="text-gray-400 text-xs">• Reçu de : ${rep.auteur.prenom} ${rep.auteur.nom} (${rep.auteur.role})</span>
                                        </div>
                                        <p class="text-xs text-gray-300">${rep.activiteJournaliere}</p>
                                    </div>
                                    <div class="flex items-center gap-2 shrink-0">
                                        <button type="button" onclick="approuverRapportParSuperAdmin('${rep.id}')"
                                            class="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition flex items-center gap-1.5 cursor-pointer">
                                            <i data-lucide="check-check" class="w-4 h-4"></i> Viser & Approuver pour la Direction Générale
                                        </button>
                                        <button type="button" onclick="demanderRevisionRapport('${rep.id}')"
                                            class="px-3 py-2.5 bg-white/10 hover:bg-white/20 text-gray-300 text-xs font-bold rounded-xl transition cursor-pointer">
                                            🔄 Demander Correction
                                        </button>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                ` : ''}

                <!-- LES 2 GRANDES CARTES VIP DE CHOIX D'ÉTABLISSEMENT -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto mb-10">
                    
                    <!-- CARTE 1 : C.S. HARMONIE (PRIMAIRE) -->
                    <div onclick="switchEcoleRapport('Harmonie')"
                        class="group glass-panel p-8 rounded-3xl border border-emerald-500/30 bg-gradient-to-b from-emerald-500/10 via-emerald-500/5 to-transparent hover:border-emerald-400 hover:shadow-2xl hover:shadow-emerald-500/20 transition-all duration-300 cursor-pointer relative overflow-hidden flex flex-col justify-between">
                        <div class="absolute -right-10 -top-10 w-44 h-44 bg-emerald-500/15 rounded-full blur-3xl group-hover:scale-125 transition"></div>

                        <div>
                            <div class="flex items-center justify-between mb-5">
                                <div class="w-16 h-16 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-3xl font-black border border-emerald-500/30 shadow-lg shadow-emerald-500/20">
                                    🏫
                                </div>
                                <div class="text-right">
                                    <span class="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${harRep ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-gray-500/20 text-gray-400 border border-gray-500/40'} flex items-center gap-1.5">
                                        <span class="w-2 h-2 rounded-full ${harRep ? 'bg-emerald-400 animate-pulse' : 'bg-gray-400'}"></span>
                                        ${harRep ? 'Rapport Disponible' : 'En Attente de Rapport'}
                                    </span>
                                    <p class="text-[9px] text-gray-400 mt-1 font-mono">${harRep ? ('Visa : ' + harRep.approvedBy?.visaNumber) : 'Aucun visa émis'}</p>
                                </div>
                            </div>

                            <h3 class="text-2xl font-black text-white group-hover:text-emerald-300 transition uppercase tracking-tight">C.S. Harmonie</h3>
                            <p class="text-xs text-emerald-400 font-bold uppercase tracking-wider mt-0.5">Direction du Primaire & Maternelle</p>
                            
                            <div class="mt-4 p-3.5 rounded-xl bg-white/5 border border-white/5 space-y-1">
                                <p class="text-xs text-gray-300">
                                    Direction Locale : <strong class="text-white">${nomDPHarmonie}</strong>
                                </p>
                                <p class="text-[11px] text-gray-400">
                                    ${harRep ? `Dernier rapport : <strong class="text-emerald-400">${harRep.date}</strong> • Statut : <strong class="text-emerald-300">Approuvé</strong>` : 'En attente de la rentrée et des inscriptions'}
                                </p>
                            </div>

                            <div class="grid grid-cols-3 gap-2 mt-4 p-3 rounded-xl bg-black/30 border border-white/5 text-center">
                                <div><p class="text-[9px] text-gray-400 uppercase font-bold">Élèves</p><p class="text-sm font-black text-white">${harRep ? harRep.effectifEleves.presents : '0'}</p></div>
                                <div><p class="text-[9px] text-gray-400 uppercase font-bold">Enseignants</p><p class="text-sm font-black text-emerald-400">${harRep ? harRep.personnelEnseignants.presents : '--'}</p></div>
                                <div><p class="text-[9px] text-gray-400 uppercase font-bold">Visiteurs</p><p class="text-sm font-black text-amber-400">${harRep ? (harRep.visiteurs?.length || 0) : 0}</p></div>
                            </div>
                        </div>

                        <div class="mt-8 pt-4 border-t border-white/10 flex items-center justify-between">
                            <span class="text-xs font-black uppercase tracking-wider text-emerald-300 group-hover:underline">
                                Consulter le Rapport Harmonie
                            </span>
                            <span class="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-black group-hover:translate-x-1 transition">➔</span>
                        </div>
                    </div>

                    <!-- CARTE 2 : G.S. RETROUVAILLES (SECONDAIRE) -->
                    <div onclick="switchEcoleRapport('Retrouvailles')"
                        class="group glass-panel p-8 rounded-3xl border border-purple-500/30 bg-gradient-to-b from-purple-500/10 via-purple-500/5 to-transparent hover:border-purple-400 hover:shadow-2xl hover:shadow-purple-500/20 transition-all duration-300 cursor-pointer relative overflow-hidden flex flex-col justify-between">
                        <div class="absolute -right-10 -top-10 w-44 h-44 bg-purple-500/15 rounded-full blur-3xl group-hover:scale-125 transition"></div>

                        <div>
                            <div class="flex items-center justify-between mb-5">
                                <div class="w-16 h-16 rounded-2xl bg-purple-500/20 text-purple-400 flex items-center justify-center text-3xl font-black border border-purple-500/30 shadow-lg shadow-purple-500/20">
                                    🎓
                                </div>
                                <div class="text-right">
                                    <span class="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${retRep ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40' : 'bg-gray-500/20 text-gray-400 border border-gray-500/40'} flex items-center gap-1.5">
                                        <span class="w-2 h-2 rounded-full ${retRep ? 'bg-purple-400 animate-pulse' : 'bg-gray-400'}"></span>
                                        ${retRep ? 'Rapport Disponible' : 'En Attente de Rapport'}
                                    </span>
                                    <p class="text-[9px] text-gray-400 mt-1 font-mono">${retRep ? ('Visa : ' + retRep.approvedBy?.visaNumber) : 'Aucun visa émis'}</p>
                                </div>
                            </div>

                            <h3 class="text-2xl font-black text-white group-hover:text-purple-300 transition uppercase tracking-tight">G.S. Retrouvailles</h3>
                            <p class="text-xs text-purple-400 font-bold uppercase tracking-wider mt-0.5">Direction du Secondaire & Humanités</p>

                            <div class="mt-4 p-3.5 rounded-xl bg-white/5 border border-white/5 space-y-1">
                                <p class="text-xs text-gray-300">
                                    Direction Locale : <strong class="text-white">${nomPrefRetrouvailles}</strong>
                                </p>
                                <p class="text-[11px] text-gray-400">
                                    ${retRep ? `Dernier rapport : <strong class="text-purple-400">${retRep.date}</strong> • Statut : <strong class="text-purple-300">Approuvé</strong>` : 'En attente de la rentrée et des inscriptions'}
                                </p>
                            </div>

                            <div class="grid grid-cols-3 gap-2 mt-4 p-3 rounded-xl bg-black/30 border border-white/5 text-center">
                                <div><p class="text-[9px] text-gray-400 uppercase font-bold">Élèves</p><p class="text-sm font-black text-white">${retRep ? retRep.effectifEleves.presents : '0'}</p></div>
                                <div><p class="text-[9px] text-gray-400 uppercase font-bold">Enseignants</p><p class="text-sm font-black text-purple-400">${retRep ? retRep.personnelEnseignants.presents : '--'}</p></div>
                                <div><p class="text-[9px] text-gray-400 uppercase font-bold">Visiteurs</p><p class="text-sm font-black text-amber-400">${retRep ? (retRep.visiteurs?.length || 0) : 0}</p></div>
                            </div>
                        </div>

                        <div class="mt-8 pt-4 border-t border-white/10 flex items-center justify-between">
                            <span class="text-xs font-black uppercase tracking-wider text-purple-300 group-hover:underline">
                                Consulter le Rapport Retrouvailles
                            </span>
                            <span class="w-8 h-8 rounded-full bg-purple-500/20 text-purple-300 flex items-center justify-center font-black group-hover:translate-x-1 transition">➔</span>
                        </div>
                    </div>
                </div>
            `;
            if (window.lucide) lucide.createIcons();
            return;
        }

        // ══════════════════════════════════════════════════════════════
        // ÉTAPE 2 : DÉTAILS DU RAPPORT OFFICIEL DE L'ÉCOLE CHOISIE
        // ══════════════════════════════════════════════════════════════
        const approvedForSchool = reports.filter(r => r.ecole === selectedEco && r.status === 'approved')
                                         .sort((a,b) => b.date.localeCompare(a.date));
        const latestApproved = approvedForSchool[0];

        ui.content.innerHTML = `
            <!-- Barre Supérieure avec Retour au Choix des Écoles -->
            <div class="mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div class="flex items-center gap-4">
                    <button type="button" onclick="resetEcoleRapportChoice()"
                        class="px-4 py-2.5 bg-white/10 hover:bg-white/20 border border-white/15 text-white font-black text-xs uppercase tracking-wider rounded-xl transition flex items-center gap-2 cursor-pointer shadow-md">
                        <span>←</span>
                        <span>Choisir une Autre École</span>
                    </button>
                    <div>
                        <div class="flex items-center gap-2">
                            <span class="text-xl">${selectedEco === 'Harmonie' ? '🏫' : '🎓'}</span>
                            <h2 class="text-2xl font-black text-white uppercase tracking-tight">
                                Rapport Journalier — ${selectedEco === 'Harmonie' ? 'C.S. Harmonie (Primaire)' : 'G.S. Retrouvailles (Secondaire)'}
                            </h2>
                        </div>
                        <p class="text-xs text-amber-300/90 font-bold uppercase tracking-widest mt-0.5">Gouvernance Institutionnelle • Direction Générale</p>
                    </div>
                </div>

                <!-- Basculeur Rapide d'Établissement -->
                <div class="p-1.5 bg-white/5 border border-white/10 rounded-2xl flex items-center gap-2">
                    <button type="button" onclick="switchEcoleRapport('Harmonie')"
                        class="px-4 py-2 rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${selectedEco === 'Harmonie' ? 'bg-emerald-500 text-gray-950 font-black shadow-lg' : 'text-gray-400 hover:text-white'}">
                        <span>🏫 Harmonie</span>
                    </button>
                    <button type="button" onclick="switchEcoleRapport('Retrouvailles')"
                        class="px-4 py-2 rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${selectedEco === 'Retrouvailles' ? 'bg-purple-600 text-white font-black shadow-lg' : 'text-gray-400 hover:text-white'}">
                        <span>🎓 Retrouvailles</span>
                    </button>
                </div>
            </div>

            <!-- SECTION SPÉCIALE SUPER-ADMIN : RAPPORTS EN ATTENTE DE VISA -->
            ${isSuperAdminRole && pendingReports.length > 0 ? `
                <div class="glass-panel p-6 rounded-3xl border-2 border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-yellow-500/5 to-transparent mb-8 shadow-2xl">
                    <div class="flex items-center justify-between mb-4">
                        <div class="flex items-center gap-2.5">
                            <span class="w-3 h-3 rounded-full bg-amber-400 animate-ping"></span>
                            <h3 class="text-sm font-black text-amber-300 uppercase tracking-wider">
                                📥 Rapports Journaliers en Attente de Votre Visa d'Approbation (${pendingReports.length})
                            </h3>
                        </div>
                        <span class="text-xs text-gray-400">La Direction Générale ne verra ces rapports qu'après votre approbation</span>
                    </div>

                    <div class="space-y-4">
                        ${pendingReports.map(rep => `
                            <div class="p-5 rounded-2xl bg-black/40 border border-amber-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div class="space-y-1">
                                    <div class="flex items-center gap-2">
                                        <span class="px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase ${rep.ecole === 'Harmonie' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-purple-500/20 text-purple-300 border border-purple-500/40'}">${rep.ecole}</span>
                                        <strong class="text-white text-xs">Rapport du ${rep.date}</strong>
                                        <span class="text-gray-400 text-xs">• Reçu de : ${rep.auteur.prenom} ${rep.auteur.nom} (${rep.auteur.role})</span>
                                    </div>
                                    <p class="text-xs text-gray-300">${rep.activiteJournaliere}</p>
                                </div>
                                <div class="flex items-center gap-2 shrink-0">
                                    <button type="button" onclick="approuverRapportParSuperAdmin('${rep.id}')"
                                        class="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition flex items-center gap-1.5 cursor-pointer">
                                        <i data-lucide="check-check" class="w-4 h-4"></i> Viser & Transmettre à la Direction Générale
                                    </button>
                                    <button type="button" onclick="demanderRevisionRapport('${rep.id}')"
                                        class="px-3 py-2.5 bg-white/10 hover:bg-white/20 text-gray-300 text-xs font-bold rounded-xl transition cursor-pointer">
                                        🔄 Demander Correction
                                    </button>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            ` : ''}

            <!-- AFFICHAGE DU RAPPORT DU JOUR APPROUVÉ POUR L'ÉTABLISSEMENT SÉLECTIONNÉ -->
            ${latestApproved ? `
                <div class="glass-panel p-8 rounded-3xl border border-white/10 shadow-2xl mb-8 relative overflow-hidden">
                    <div class="absolute -right-20 -top-20 w-60 h-60 ${selectedEco === 'Harmonie' ? 'bg-emerald-500/10' : 'bg-purple-500/10'} rounded-full blur-3xl pointer-events-none"></div>

                    <!-- Bandeau Officiel de Visa Super-Admin -->
                    <div class="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                        <div class="flex items-center gap-3">
                            <div class="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-black text-xl">
                                ✓
                            </div>
                            <div>
                                <div class="flex items-center gap-2">
                                    <span class="text-xs font-black uppercase text-emerald-400 tracking-wider">
                                        Rapport Certifié & Approuvé par le Super-Administrateur
                                    </span>
                                    <span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px] font-black border border-emerald-500/30">
                                        ${latestApproved.approvedBy?.visaNumber || 'VISA-OFFICIEL'}
                                    </span>
                                </div>
                                <p class="text-[11px] text-gray-300 mt-0.5">
                                    Visé par <strong>${latestApproved.approvedBy?.prenom} ${latestApproved.approvedBy?.nom}</strong> le ${latestApproved.approvedBy ? new Date(latestApproved.approvedBy.approvedAt).toLocaleDateString('fr-FR') : ''} • Émis par le <strong>${latestApproved.auteur.role}</strong>
                                </p>
                            </div>
                        </div>
                        <button type="button" onclick="printReportDocumentAdmin('${latestApproved.id}')"
                            class="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition cursor-pointer shrink-0">
                            <i data-lucide="printer" class="w-4 h-4"></i> Imprimer la Fiche A4
                        </button>
                    </div>

                    <!-- KPIs Assiduité & Présences (SANS AUCUNE FINANCE) -->
                    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                        <div class="p-4 rounded-2xl bg-white/5 border border-white/10">
                            <p class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Assiduité Élèves</p>
                            <h4 class="text-2xl font-black text-white mt-1">${latestApproved.effectifEleves.tauxAssiduite}%</h4>
                            <p class="text-[10px] text-emerald-400 mt-0.5">${latestApproved.effectifEleves.presents} présents / ${latestApproved.effectifEleves.totalInscrits} inscrits</p>
                        </div>
                        <div class="p-4 rounded-2xl bg-white/5 border border-white/10">
                            <p class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Enseignants Présents</p>
                            <h4 class="text-2xl font-black text-emerald-400 mt-1">${latestApproved.personnelEnseignants.presents} / ${latestApproved.personnelEnseignants.totalEnseignants}</h4>
                            <p class="text-[10px] text-gray-400 mt-0.5">${latestApproved.personnelEnseignants.absents} absent(s)</p>
                        </div>
                        <div class="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                            <p class="text-[10px] font-black text-amber-400 uppercase tracking-widest">Retards Constatés</p>
                            <h4 class="text-2xl font-black text-amber-400 mt-1">${latestApproved.personnelEnseignants.retards}</h4>
                            <p class="text-[10px] text-amber-300 mt-0.5 truncate" title="${latestApproved.personnelEnseignants.detailsRetards}">${latestApproved.personnelEnseignants.detailsRetards || 'Aucun'}</p>
                        </div>
                        <div class="p-4 rounded-2xl bg-white/5 border border-white/10">
                            <p class="text-[10px] font-black text-blue-400 uppercase tracking-widest">Visiteurs Reçus</p>
                            <h4 class="text-2xl font-black text-white mt-1">${latestApproved.visiteurs?.length || 0}</h4>
                            <p class="text-[10px] text-gray-400 mt-0.5">Personnalités & parents</p>
                        </div>
                    </div>

                    <!-- Synthèse Exécutive IA -->
                    <div class="p-5 rounded-2xl bg-gradient-to-r from-purple-500/10 via-indigo-500/10 to-transparent border border-purple-500/20 mb-6">
                        <div class="flex items-center gap-2 mb-1.5">
                            <i data-lucide="sparkles" class="w-4 h-4 text-purple-400"></i>
                            <h4 class="text-xs font-black uppercase text-purple-300 tracking-wider">Synthèse Exécutive IA pour la Direction Générale</h4>
                        </div>
                        <p class="text-xs text-gray-200 leading-relaxed font-medium">${latestApproved.aiExecutiveSummary}</p>
                    </div>

                    <!-- Activités de la Journée -->
                    <div class="p-6 rounded-2xl bg-white/5 border border-white/10 mb-6 space-y-2">
                        <h4 class="text-xs font-black uppercase text-amber-400 tracking-wider flex items-center gap-2">
                            <i data-lucide="file-text" class="w-4 h-4"></i> Activités & Déroulement de la Journée
                        </h4>
                        <p class="text-xs text-gray-200 leading-relaxed whitespace-pre-line">${latestApproved.activiteJournaliere}</p>
                    </div>

                    <!-- Registre des Visiteurs Extérieurs -->
                    <div class="p-6 rounded-2xl bg-white/5 border border-white/10 mb-6 space-y-3">
                        <h4 class="text-xs font-black uppercase text-amber-400 tracking-wider flex items-center gap-2">
                            <i data-lucide="users" class="w-4 h-4"></i> Registre des Personnalités & Visiteurs du Jour
                        </h4>
                        <div class="overflow-x-auto">
                            <table class="w-full text-left text-xs">
                                <thead>
                                    <tr class="text-[10px] uppercase text-gray-400 border-b border-white/10">
                                        <th class="py-2">Heure</th>
                                        <th class="py-2">Nom & Prénom</th>
                                        <th class="py-2">Qualité</th>
                                        <th class="py-2">Objet de la Visite</th>
                                        <th class="py-2">Décision / Suite Donnée</th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-white/5 text-gray-300">
                                    ${(latestApproved.visiteurs && latestApproved.visiteurs.length > 0) ? latestApproved.visiteurs.map(v => `
                                        <tr>
                                            <td class="py-2.5 font-mono text-amber-300">${v.heure}</td>
                                            <td class="py-2.5 font-bold text-white">${v.nom}</td>
                                            <td class="py-2.5 text-gray-400">${v.qualite}</td>
                                            <td class="py-2.5">${v.but}</td>
                                            <td class="py-2.5 text-emerald-400 font-medium">${v.suite}</td>
                                        </tr>
                                    `).join('') : '<tr><td colspan="5" class="py-3 text-center text-gray-400 italic">Aucun visiteur répertorié pour cette date.</td></tr>'}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- Discipline & Infirmerie -->
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div class="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                            <h5 class="text-xs font-black uppercase text-amber-400 flex items-center gap-1.5">
                                <i data-lucide="shield-alert" class="w-3.5 h-3.5"></i> Discipline & Climat Scolaire
                            </h5>
                            <p class="text-xs text-gray-300 mt-1">${latestApproved.disciplineClimat?.incidents || 'Rien à signaler.'}</p>
                        </div>
                        <div class="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                            <h5 class="text-xs font-black uppercase text-cyan-400 flex items-center gap-1.5">
                                <i data-lucide="heart-pulse" class="w-3.5 h-3.5"></i> Santé & Infirmerie
                            </h5>
                            <p class="text-xs text-gray-300 mt-1">${latestApproved.disciplineClimat?.infirmerie || 'Rien à signaler.'}</p>
                        </div>
                    </div>

                    <!-- Directives du Directeur / Préfet -->
                    <div class="p-5 rounded-2xl bg-white/5 border border-white/10 mb-6 space-y-1">
                        <h5 class="text-xs font-black uppercase text-white tracking-wider flex items-center gap-1.5">
                            📢 Directives de la Direction Locale
                        </h5>
                        <p class="text-xs text-gray-300 mt-1 italic">${latestApproved.directivesDirecteur || 'Application stricte des consignes en vigueur.'}</p>
                    </div>

                    <!-- ZONE EXÉCUTIVE : DIRECTIVE DE LA DIRECTION GÉNÉRALE (PROMOTEUR) -->
                    <div class="p-6 rounded-2xl bg-gradient-to-r from-amber-500/15 via-yellow-500/10 to-transparent border-2 border-amber-500/40">
                        <div class="flex items-center justify-between mb-2">
                            <label class="block text-xs font-black uppercase text-amber-300 tracking-wider flex items-center gap-2">
                                <span>👑</span>
                                <span>Directive & Prise d'Acte de la Direction Générale (Promoteur)</span>
                            </label>
                            <span class="text-[10px] text-amber-400/80 uppercase tracking-widest font-bold">Sauvegardé dans Neon BD</span>
                        </div>
                        <textarea id="directive-promoteur-${latestApproved.id}" rows="2" placeholder="Inscrivez ici vos remarques, instructions ou félicitations pour le Préfet ou le D.P..."
                            class="w-full p-3 bg-black/40 border border-amber-500/30 rounded-xl text-xs text-white placeholder-gray-500 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 leading-relaxed">${latestApproved.directivesPromoteur || ''}</textarea>
                        <div class="flex justify-end mt-2">
                            <button type="button" onclick="savePromoteurDirective('${latestApproved.id}')"
                                class="px-4 py-2 bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 text-gray-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition cursor-pointer">
                                💾 Enregistrer ma Directive
                            </button>
                        </div>
                    </div>
                </div>
            ` : `
                <div class="glass-panel p-12 rounded-3xl border border-white/10 text-center space-y-4 mb-8">
                    <div class="w-20 h-20 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto text-3xl">
                        🏫
                    </div>
                    <h3 class="text-xl font-black text-white uppercase tracking-tight">Aucun rapport validé pour ${selectedEco === 'Harmonie' ? 'le C.S. Harmonie' : 'le G.S. Retrouvailles'}</h3>
                    <p class="text-xs text-gray-400 max-w-lg mx-auto leading-relaxed">
                        Le système officiel est prêt et sécurisé avec la base de données <strong>Neon BD</strong>.
                        <br><br>
                        <span class="text-amber-300 font-bold">En attente de la rentrée scolaire, des inscriptions officielles des enfants et de l'envoi du premier rapport officiel par la Direction (${selectedEco === 'Harmonie' ? nomDPHarmonie : nomPrefRetrouvailles}).</span>
                    </p>
                </div>
            `}

            <!-- ARCHIVES DES RAPPORTS DE L'ÉCOLE -->
            <div class="glass-panel p-6 rounded-3xl border border-white/10">
                <h3 class="font-black text-sm uppercase tracking-widest text-gray-300 mb-4 flex items-center gap-2">
                    <i data-lucide="archive" class="w-4 h-4 text-purple-400"></i>
                    Archives des Rapports Journaliers — ${selectedEco === 'Harmonie' ? 'C.S. Harmonie' : 'G.S. Retrouvailles'}
                </h3>
                <div class="space-y-3">
                    ${approvedForSchool.length > 0 ? approvedForSchool.map(r => `
                        <div class="p-4 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between gap-4 hover:bg-white/10 transition">
                            <div class="space-y-0.5">
                                <div class="flex items-center gap-2">
                                    <span class="text-xs font-black text-white font-mono">#${r.id}</span>
                                    <span class="text-xs text-gray-400">• Date : ${r.date}</span>
                                    <span class="text-[10px] text-emerald-400 font-bold">Visa Super-Admin : ${r.approvedBy?.visaNumber}</span>
                                </div>
                                <p class="text-xs text-gray-300 line-clamp-1">${r.activiteJournaliere}</p>
                            </div>
                            <button type="button" onclick="printReportDocumentAdmin('${r.id}')"
                                class="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 shrink-0 cursor-pointer">
                                <i data-lucide="printer" class="w-3.5 h-3.5"></i> Imprimer A4
                            </button>
                        </div>
                    `).join('') : '<p class="text-xs text-gray-400 italic py-2">Aucune archive pour le moment. En attente des premières activités scolaires.</p>'}
                </div>
            </div>
        `;

        if (window.lucide) lucide.createIcons();
    }


    window.printReportDocumentAdmin = function(reportId) {
        const reports = getDailyReportsDb();
        const rep = reports.find(r => r.id === reportId);
        if (!rep) return;

        const printWin = window.open('', '_blank', 'width=850,height=1100');
        printWin.document.write(`
          <html>
          <head>
            <title>Rapport Journalier - ${rep.ecole} - ${rep.date}</title>
            <style>
              body { font-family: 'Times New Roman', serif; margin: 30px; color: #111; font-size: 13px; line-height: 1.4; }
              .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 12px; margin-bottom: 16px; }
              .header h1 { margin: 0; font-size: 16px; text-transform: uppercase; }
              .header h2 { margin: 2px 0; font-size: 14px; text-transform: uppercase; font-weight: normal; }
              .header h3 { margin: 4px 0 0 0; font-size: 13px; font-weight: bold; text-decoration: underline; }
              .section-title { font-size: 13px; font-weight: bold; text-transform: uppercase; background: #f0f0f0; padding: 4px 8px; margin: 12px 0 6px 0; border-left: 4px solid #333; }
              table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 12px; }
              th, td { border: 1px solid #444; padding: 5px 8px; text-align: left; }
              th { background: #f4f4f4; }
              .signatures { display: flex; justify-content: space-between; margin-top: 40px; page-break-inside: avoid; }
              .sign-box { text-align: center; width: 45%; border-top: 1px solid #222; padding-top: 6px; }
              .stamp { border: 2px solid #15803d; color: #15803d; padding: 4px 8px; display: inline-block; font-weight: bold; text-transform: uppercase; font-size: 11px; margin-top: 6px; }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>RÉPUBLIQUE DÉMOCRATIQUE DU CONGO</h1>
              <h2>MINISTÈRE DE L'ÉDUCATION NATIONALE ET NOUVELLE CITOYENNETÉ</h2>
              <h2>${rep.ecole === 'Harmonie' ? 'COMPLEXE SCOLAIRE HARMONIE (MATERNELLE & PRIMAIRE)' : 'GROUPE SCOLAIRE RETROUVAILLES (SECONDAIRE & HUMANITÉS)'}</h2>
              <h3>RAPPORT JOURNALIER OFFICIEL DE LA DIRECTION</h3>
            </div>

            <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:12px;">
              <div><strong>Rapport N° :</strong> ${rep.id}</div>
              <div><strong>Date :</strong> ${rep.date}</div>
              <div><strong>Établissement :</strong> ${rep.ecole}</div>
            </div>

            <div class="section-title">I. ASSIDUITÉ DES ÉLÈVES</div>
            <table>
              <tr>
                <th>Effectif Total Inscrits</th>
                <th>Élèves Présents</th>
                <th>Élèves Absents</th>
                <th>Taux de Fréquentation</th>
              </tr>
              <tr>
                <td>${rep.effectifEleves.totalInscrits}</td>
                <td>${rep.effectifEleves.presents}</td>
                <td>${rep.effectifEleves.absents}</td>
                <td>${rep.effectifEleves.tauxAssiduite}%</td>
              </tr>
            </table>

            <div class="section-title">II. PRÉSENCE DU PERSONNEL ENSEIGNANT</div>
            <table>
              <tr>
                <th>Enseignants Prévus</th>
                <th>Présents</th>
                <th>Absents</th>
                <th>Retards</th>
                <th>Détail des Retards</th>
              </tr>
              <tr>
                <td>${rep.personnelEnseignants.totalEnseignants}</td>
                <td>${rep.personnelEnseignants.presents}</td>
                <td>${rep.personnelEnseignants.absents}</td>
                <td>${rep.personnelEnseignants.retards}</td>
                <td>${rep.personnelEnseignants.detailsRetards || 'Néant'}</td>
              </tr>
            </table>

            <div class="section-title">III. ACTIVITÉS PÉDAGOGIQUES & DÉROULEMENT DU JOUR</div>
            <p style="margin:4px 0 10px 0; text-align:justify;">${rep.activiteJournaliere}</p>

            <div class="section-title">IV. REGISTRE DES VISITEURS EXTÉRIEURS</div>
            <table>
              <tr>
                <th style="width:60px;">Heure</th>
                <th>Nom du Visiteur</th>
                <th>Qualité</th>
                <th>Objet de la Visite</th>
                <th>Suite Donnée</th>
              </tr>
              ${(rep.visiteurs && rep.visiteurs.length > 0) ? rep.visiteurs.map(v => `
                <tr>
                  <td>${v.heure}</td>
                  <td>${v.nom}</td>
                  <td>${v.qualite}</td>
                  <td>${v.but}</td>
                  <td>${v.suite}</td>
                </tr>
              `).join('') : '<tr><td colspan="5" style="text-align:center; font-style:italic;">Aucun visiteur extérieur enregistré ce jour</td></tr>'}
            </table>

            <div class="section-title">V. DISCIPLINE & SANTÉ</div>
            <p><strong>Incidents / Sanctions :</strong> ${rep.disciplineClimat?.incidents || 'R.A.S'}</p>
            <p><strong>Infirmerie / Soins :</strong> ${rep.disciplineClimat?.infirmerie || 'R.A.S'}</p>

            <div class="section-title">VI. DIRECTIVES DE LA DIRECTION</div>
            <p>${rep.directivesDirecteur || 'Application stricte du programme scolaire en cours.'}</p>

            ${rep.directivesPromoteur ? `
              <div class="section-title">VII. PRISE D'ACTE & DIRECTIVES DU PROMOTEUR (DIRECTION GÉNÉRALE)</div>
              <p style="font-style:italic; font-weight:bold; color:#854d0e;">${rep.directivesPromoteur}</p>
            ` : ''}

            <div class="signatures">
              <div class="sign-box">
                Pour la Direction de l'Établissement<br>
                <strong>${rep.auteur.prenom} ${rep.auteur.nom}</strong><br>
                <em>${rep.auteur.role}</em>
              </div>
              <div class="sign-box">
                Pour le Super-Administrateur Général<br>
                ${rep.approvedBy ? `
                  <strong>${rep.approvedBy.prenom} ${rep.approvedBy.nom}</strong><br>
                  <span class="stamp">VISÉ & APPROUVÉ (${rep.approvedBy.visaNumber})</span>
                ` : '<em>En attente de visa</em>'}
              </div>
            </div>
          </body>
          </html>
        `);
        printWin.document.close();
        printWin.focus();
        setTimeout(() => { printWin.print(); }, 500);
    };


    // ==========================================
    // HELPERS
    // ==========================================
    function initDashboardCharts() {
        if (!window.ApexCharts) return;
        const inst = db.institutions[db.ecoleActive], isD = document.documentElement.classList.contains('dark');
        new ApexCharts(document.getElementById('chartRev'), {
            series: [{ name: 'Recettes', data: [15, 30, 25, 55, 40, inst.finance.revenus / 1000] }],
            chart: { type: 'area', height: 320, toolbar: { show: false } }, colors: ['#22c55e'], theme: { mode: isD ? 'dark' : 'light' }
        }).render();
        new ApexCharts(document.getElementById('chartPed'), {
            series: [45, 30, 25],
            chart: { type: 'donut', height: 320 }, labels: ['Maternelle', 'Primaire', 'Reste'], theme: { mode: isD ? 'dark' : 'light' }
        }).render();
    }

    function createKPI(t, v, i, c, b) {
        return `<div class="glass-panel p-5 rounded-2xl flex items-center gap-4 hover:translate-y-[-3px] transition-all cursor-move border border-white/10">
            <div class="w-12 h-12 rounded-xl ${b} ${c} flex items-center justify-center shrink-0"><i data-lucide="${i}" class="w-6 h-6"></i></div>
            <div><p class="text-[10px] font-black text-gray-400 uppercase tracking-widest">${t}</p><h4 class="text-2xl font-black dark:text-white">${v}</h4></div>
        </div>`;
    }

    function renderPedagogie() {
        const inst = db.institutions[db.ecoleActive];
        const isRetro = db.ecoleActive === 'Retrouvailles';

        // Define action listeners
        window.approuverInscription = function (id) {
            inst.pedagogie.nouvellesInscriptions = inst.pedagogie.nouvellesInscriptions.filter(i => i.id !== id);
            saveDb();
            renderPedagogie();
        };

        // Sample bulletin data for demonstration
        const sampleBulletin = {
            eleve: 'MUKENDI KABUYA David',
            classe: isRetro ? '3ème Humanités (Scientifique)' : '4ème Primaire',
            trimestre: '2ème Trimestre',
            matieres: isRetro ? [
                { cours: 'Mathématiques', max: 50, pts: 42, appreciation: 'Bien' },
                { cours: 'Physique-Chimie', max: 50, pts: 38, appreciation: 'Assez Bien' },
                { cours: 'Biologie', max: 30, pts: 26, appreciation: 'Bien' },
                { cours: 'Français', max: 50, pts: 45, appreciation: 'Très Bien' },
                { cours: 'Histoire-Géo', max: 30, pts: 22, appreciation: 'Assez Bien' },
                { cours: 'Anglais', max: 30, pts: 24, appreciation: 'Bien' },
                { cours: 'ECM', max: 20, pts: 18, appreciation: 'Excellent' },
                { cours: 'Informatique', max: 20, pts: 19, appreciation: 'Excellent' },
                { cours: 'Sport & EPS', max: 20, pts: 17, appreciation: 'Bien' }
            ] : [
                { cours: 'Calcul/Arithmétique', max: 50, pts: 40, appreciation: 'Bien' },
                { cours: 'Langue Française', max: 50, pts: 43, appreciation: 'Très Bien' },
                { cours: 'Éveil Scientifique', max: 30, pts: 26, appreciation: 'Bien' },
                { cours: 'Histoire-Géo', max: 20, pts: 17, appreciation: 'Bien' },
                { cours: 'EPS', max: 20, pts: 18, appreciation: 'Très Bien' },
                { cours: 'Morale/Religion', max: 30, pts: 26, appreciation: 'Excellent' }
            ]
        };
        const totalPts = sampleBulletin.matieres.reduce((s, m) => s + m.pts, 0);
        const totalMax = sampleBulletin.matieres.reduce((s, m) => s + m.max, 0);
        const pct = Math.round((totalPts / totalMax) * 100);

        ui.content.innerHTML = `
            <div class="mb-8 flex justify-between items-end">
                <div>
                    <h2 class="text-3xl font-black dark:text-white uppercase tracking-tighter">Pédagogie & Palmarès EPST</h2>
                    <p class="text-xs text-gray-400 font-bold mt-1 uppercase tracking-widest">${db.ecoleActive} — Gestion académique EPST Kinshasa</p>
                </div>
                <button onclick="document.getElementById('modal-bulletin').classList.remove('hidden')" class="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 text-gray-950 font-black rounded-xl shadow-lg hover:shadow-xl transition flex items-center gap-2 text-sm">
                    <i data-lucide="file-text" class="w-4 h-4"></i> Aperçu Bulletin
                </button>
            </div>

            <!-- Modal Bulletin -->
            <div id="modal-bulletin" class="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 hidden flex items-center justify-center p-4">
                <div class="bg-white text-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden">
                    <div class="p-6 bg-blue-900 text-white text-center">
                        <div class="text-lg font-black uppercase">${db.ecoleActive === 'Retrouvailles' ? 'Groupe Scolaire Retrouvailles' : 'Complexe Scolaire Harmonie'}</div>
                        <div class="text-sm mt-1">Bulletin Scolaire Officiel — ${sampleBulletin.trimestre} — Année 2025-2026</div>
                    </div>
                    <div class="p-6">
                        <div class="grid grid-cols-2 gap-4 mb-4 text-sm">
                            <div><strong>Élève :</strong> ${sampleBulletin.eleve}</div>
                            <div><strong>Classe :</strong> ${sampleBulletin.classe}</div>
                        </div>
                        <table class="w-full text-sm border border-gray-200 rounded-xl overflow-hidden mb-4">
                            <thead class="bg-gray-100 text-xs font-black uppercase text-gray-600">
                                <tr>
                                    <th class="p-2 text-left">Cours</th>
                                    <th class="p-2 text-center">/ Max</th>
                                    <th class="p-2 text-center">Points</th>
                                    <th class="p-2 text-center">%</th>
                                    <th class="p-2 text-left">Appréciation</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-gray-100">
                                ${sampleBulletin.matieres.map(m => `
                                <tr>
                                    <td class="p-2 font-semibold">${m.cours}</td>
                                    <td class="p-2 text-center text-gray-500">${m.max}</td>
                                    <td class="p-2 text-center font-black ${m.pts/m.max >= 0.7 ? 'text-green-600' : m.pts/m.max >= 0.5 ? 'text-amber-600' : 'text-red-600'}">${m.pts}</td>
                                    <td class="p-2 text-center">${Math.round(m.pts/m.max*100)}%</td>
                                    <td class="p-2 text-xs">${m.appreciation}</td>
                                </tr>`).join('')}
                            </tbody>
                            <tfoot class="bg-blue-50 font-black">
                                <tr>
                                    <td class="p-2">TOTAL GÉNÉRAL</td>
                                    <td class="p-2 text-center">${totalMax}</td>
                                    <td class="p-2 text-center text-blue-700">${totalPts}</td>
                                    <td class="p-2 text-center text-blue-700">${pct}%</td>
                                    <td class="p-2 text-xs">${pct >= 70 ? '✅ Admis(e)' : pct >= 50 ? '⚠️ Passable' : '❌ Insuffisant'}</td>
                                </tr>
                            </tfoot>
                        </table>
                        <div class="flex justify-end gap-3">
                            <button onclick="document.getElementById('modal-bulletin').classList.add('hidden')" class="px-4 py-2 border border-gray-300 rounded-lg text-sm font-bold hover:bg-gray-50">Fermer</button>
                            <button onclick="window.print()" class="px-5 py-2 bg-blue-700 text-white rounded-lg text-sm font-bold hover:bg-blue-600 flex items-center gap-2"><i data-lucide="printer" class="w-4 h-4"></i> Imprimer</button>
                        </div>
                    </div>
                </div>
            </div>

            <div class="grid grid-cols-1 xl:grid-cols-2 gap-8 mb-8">
                <!-- Nouvelles Inscriptions (Probation) -->
                <div class="glass-panel p-8 rounded-[2.5rem] shadow-xl border border-white/20">
                    <div class="flex items-center justify-between mb-6">
                        <h3 class="font-black text-xl uppercase tracking-wider flex items-center gap-2">
                            <i data-lucide="user-plus" class="text-brand-500 w-6 h-6"></i> Demandes en probation
                        </h3>
                        <span class="bg-red-100 text-red-600 text-xs font-black px-3 py-1 rounded-full">${inst.pedagogie.nouvellesInscriptions.length} Nouveaux</span>
                    </div>
                    
                    ${inst.pedagogie.nouvellesInscriptions.length === 0 ?
                '<p class="text-center text-sm text-gray-500 italic py-10">Aucune demande en probation.</p>' :
                `<div class="space-y-4">
                            ${inst.pedagogie.nouvellesInscriptions.map(insc => `
                                <div class="bg-[#112240]/50 dark:bg-gray-800 p-5 rounded-2xl border dark:border-gray-700 flex justify-between items-center transition-all hover:shadow-md">
                                    <div>
                                        <div class="font-bold text-gray-900 dark:text-white text-lg">${insc.nom}</div>
                                        <div class="text-xs text-gray-400 mt-1 uppercase font-semibold">
                                            Demandé pour: ${insc.classe} ${insc.option ? `| ${insc.option}` : ''}
                                        </div>
                                        <div class="text-[10px] text-gray-400 mt-1">Ref: ${insc.id} • Fait le ${insc.date}</div>
                                    </div>
                                    <div class="flex gap-2">
                                        <button onclick="approuverInscription('${insc.id}')" class="p-3 bg-green-100 text-green-700 rounded-xl hover:bg-green-200 transition-colors" title="Approuver et Intégrer">
                                            <i data-lucide="check" class="w-5 h-5"></i>
                                        </button>
                                        <button onclick="approuverInscription('${insc.id}')" class="p-3 bg-red-100 text-red-700 rounded-xl hover:bg-red-200 transition-colors" title="Rejeter">
                                            <i data-lucide="x" class="w-5 h-5"></i>
                                        </button>
                                    </div>
                                </div>
                            `).join('')}
                        <div class="mt-8 bg-[#112240]/50/80 dark:bg-gray-800/80 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between border border-gray-100 dark:border-gray-700 shadow-inner no-print">
                            <div class="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400 font-semibold mb-4 sm:mb-0 uppercase tracking-wider">
                                <i data-lucide="info" class="w-4 h-4 text-brand-500"></i>
                                Exporter la liste d'attente
                            </div>
                            <div class="flex flex-wrap gap-3 justify-end w-full sm:w-auto">
                                <button class="group flex flex-1 sm:flex-none justify-center items-center gap-2 px-5 py-2.5 bg-[#112240]/80 dark:bg-gray-700 text-gray-700 dark:text-white border border-gray-200 dark:border-gray-600 shadow-sm hover:shadow-md font-bold rounded-xl transition-all duration-300 hover:scale-105 active:scale-95" onclick="window.print()">
                                    <i data-lucide="printer" class="w-4 h-4 text-gray-500 group-hover:text-gray-800 dark:text-gray-400 dark:group-hover:text-white"></i> 
                                    Imprimer
                                </button>
                                <button class="group flex flex-1 sm:flex-none justify-center items-center gap-2 px-5 py-2.5 bg-gradient-to-br from-red-500 to-red-600 text-white shadow-lg shadow-red-500/20 hover:shadow-red-500/40 font-bold rounded-xl transition-all duration-300 hover:scale-105 active:scale-95" onclick="alert('Génération du PDF...')">
                                    <i data-lucide="file-text" class="w-4 h-4 text-white/80 group-hover:text-white"></i> 
                                    Format PDF
                                </button>
                                <button class="group flex flex-1 sm:flex-none justify-center items-center gap-2 px-5 py-2.5 bg-gradient-to-br from-green-500 to-emerald-600 text-white shadow-lg shadow-green-500/20 hover:shadow-green-500/40 font-bold rounded-xl transition-all duration-300 hover:scale-105 active:scale-95" onclick="alert('Export Excel...')">
                                    <i data-lucide="sheet" class="w-4 h-4 text-white/80 group-hover:text-white"></i> 
                                    Format Excel
                                </button>
                            </div>
                        </div>`
            }
                </div>

                <!-- Palmarès / Performances -->
                <div class="glass-panel p-8 rounded-[2.5rem] shadow-xl border border-white/20">
                    <div class="flex items-center justify-between mb-6">
                        <h3 class="font-black text-xl uppercase tracking-wider flex items-center gap-2">
                            <i data-lucide="award" class="text-gold-500 w-6 h-6"></i> Palmarès Général
                        </h3>
                        <button class="text-xs bg-gold-100 text-gold-700 font-bold px-4 py-2 rounded-lg hover:bg-gold-200 transition">Générer Bulletin</button>
                    </div>
                    
                    <div class="space-y-4">
                        <div class="p-4 bg-[#112240]/80 dark:bg-gray-700 rounded-2xl shadow-sm border border-gray-100 flex justify-between items-center">
                            <span class="font-bold uppercase text-sm">Effectif Total</span>
                            <span class="font-black text-xl text-brand-600">${inst.pedagogie.eleves.length}</span>
                        </div>
                        <div class="p-4 bg-[#112240]/80 dark:bg-gray-700 rounded-2xl shadow-sm border border-gray-100 flex justify-between items-center">
                            <span class="font-bold uppercase text-sm">Classes Actives</span>
                            <span class="font-black text-xl text-blue-600">${inst.pedagogie.classes.length}</span>
                        </div>
                        ${db.ecoleActive === 'Retrouvailles' ? `
                        <div class="p-4 bg-[#112240]/80 dark:bg-gray-700 rounded-2xl shadow-sm border border-gray-100 flex justify-between items-center">
                            <span class="font-bold uppercase text-sm">Sections & Options</span>
                            <span class="font-black text-xl text-purple-600">${inst.pedagogie.sections.length}</span>
                        </div>
                        ` : ''}
                    </div>
                </div>
            </div>
            
            <div class="glass-panel p-8 rounded-[2.5rem] shadow-xl border border-white/20">
                <h3 class="font-black text-xl uppercase tracking-wider mb-6">Liste des Inscrits</h3>
                <div class="overflow-x-auto">
                    <table class="w-full text-left mb-6">
                        <thead class="text-xs text-gray-400 uppercase font-black border-b dark:border-gray-700">
                            <tr><th class="pb-4">Nom de l'élève</th><th class="pb-4">Classe</th><th class="pb-4 text-right no-print">Action</th></tr>
                        </thead>
                        <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
                            ${inst.pedagogie.eleves.map(e => `
                                <tr>
                                    <td class="py-4 font-bold">${e.nom}</td>
                                    <td class="py-4 text-sm">${e.classe} ${e.option ? `(${e.option})` : ''}</td>
                                    <td class="py-4 text-right no-print">
                                        <button class="text-blue-500 hover:text-blue-700 font-bold text-xs uppercase px-3 py-1 bg-blue-50 rounded-lg">Dossier</button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>

                <!-- Export actions for the Registered list -->
                <div class="mt-8 bg-[#112240]/50/80 dark:bg-gray-800/80 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between border border-gray-100 dark:border-gray-700 shadow-inner no-print">
                    <div class="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400 font-semibold mb-4 sm:mb-0 uppercase tracking-wider">
                        <i data-lucide="users" class="w-4 h-4 text-blue-500"></i>
                        Générer un registre officiel
                    </div>
                    <div class="flex flex-wrap gap-3 justify-end w-full sm:w-auto">
                        <button class="group flex flex-1 sm:flex-none justify-center items-center gap-2 px-6 py-3 bg-[#112240]/80 dark:bg-gray-700 text-gray-700 dark:text-white border border-gray-200 dark:border-gray-600 shadow-sm hover:shadow-md font-black rounded-xl transition-all duration-300 hover:scale-105 active:scale-95" onclick="window.print()">
                            <i data-lucide="printer" class="w-4 h-4 text-gray-500 group-hover:text-gray-800 dark:text-gray-400 dark:group-hover:text-white"></i> 
                            Archivage Impression
                        </button>
                        <button class="group flex flex-1 sm:flex-none justify-center items-center gap-2 px-6 py-3 bg-gradient-to-br from-gray-900 to-gray-800 dark:from-white dark:to-gray-100 text-white dark:text-gray-900 shadow-xl shadow-gray-900/20 font-black rounded-xl transition-all duration-300 hover:scale-105 active:scale-95" onclick="alert('Préparation du document PDF Officiel...')">
                            <i data-lucide="file-down" class="w-4 h-4 text-brand-300 dark:text-brand-600"></i> 
                            Télécharger PDF Sécurisé
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    function renderRH() {
        const dummyEmails = ['kasombo@retrouvailles.cd', 'matungulu@retrouvailles.cd', 'enseignant@retrouvailles.cd', 'compta@retrouvailles.cd', 'parent@retrouvailles.cd'];
        let hrUsers = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
        hrUsers = hrUsers.filter(u => !dummyEmails.includes((u.email || '').toLowerCase().trim()));

        // Mettre à jour db.rh.comptes pour refléter les vrais comptes
        db.rh.comptes = hrUsers.map(u => ({
            id: u.id,
            nom: u.nom || '',
            prenom: u.prenom || '',
            role: u.role || 'Personnel',
            statut: u.statut || 'Actif',
            ecole: u.ecole || 'Retrouvailles',
            email: u.email || '',
            password: u.password || u.mot_de_passe || '',
            classes: u.classes || [],
            login: u.login || ((u.prenom && u.nom) ? (u.prenom[0] + '.' + u.nom).toUpperCase() : (u.email || '').split('@')[0])
        }));
        saveDb();

        const allComptes = db.rh.comptes.filter(c => c.ecole === db.ecoleActive || c.ecole === 'Harmonie-Retrouvailles' || c.role === 'Super-Admin');
        const allPointages = db.rh.pointages.filter(p => p.ecole === db.ecoleActive);
        const inst = db.institutions[db.ecoleActive];
        const allClasses = inst.pedagogie.classes;

        const roleColors = {
            'Direction': 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
            'Enseignant': 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
            'Préfet': 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
            'Comptable': 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
            'DP': 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
            'Sur école': 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400',
            'D.E': 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400',
            'D.D': 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-900/30 dark:text-fuchsia-400'
        };
        const dashboardLinks = {
            'Direction': '/admin-dashboard.html',
            'Enseignant': '/teacher-dashboard.html',
            'Préfet': '/prefet-dashboard.html',
            'Comptable': '/compta-dashboard.html',
            'DP': '/prefet-dashboard.html',
            'Sur école': '/prefet-dashboard.html',
            'D.E': '/prefet-dashboard.html',
            'D.D': '/prefet-dashboard.html'
        };
        const statutPColors = { 'Présent': 'bg-green-100 text-green-700', 'Retard': 'bg-amber-100 text-amber-700', 'Absent': 'bg-red-100 text-red-700' };

        ui.content.innerHTML = `
            <div class="mb-8 flex items-end justify-between">
                <div>
                    <h2 class="text-3xl font-black dark:text-white uppercase tracking-tighter">RH & Gestion du Personnel</h2>
                    <p class="text-xs text-gray-500 font-bold mt-1 uppercase tracking-widest">${db.ecoleActive} — Contrôle total par l'Administration</p>
                </div>
                <button id="btn-add-compte" class="px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-black rounded-2xl shadow-lg hover:shadow-xl transition-all flex items-center gap-2">
                    <i data-lucide="user-plus" class="w-5 h-5"></i> Créer un Compte
                </button>
            </div>

            <!-- RH Tabs -->
            <div class="flex flex-wrap bg-white/10 dark:bg-gray-800/80 p-1.5 rounded-2xl mb-8 w-fit shadow-inner gap-1">
                <button id="rh-tab-comptes" onclick="rhTab('comptes')" class="px-6 py-2.5 text-sm font-black rounded-xl transition-all bg-[#112240]/80 dark:bg-gray-700 shadow-md text-brand-600">👤 Comptes & Accès</button>
                <button id="rh-tab-hierarchie" onclick="rhTab('hierarchie')" class="px-6 py-2.5 text-sm font-black rounded-xl transition-all text-gray-500 hover:text-gray-700">🏢 Organigramme</button>
                <button id="rh-tab-pointages" onclick="rhTab('pointages')" class="px-6 py-2.5 text-sm font-black rounded-xl transition-all text-gray-500 hover:text-gray-700">🕐 Pointages du Jour</button>
                <button id="rh-tab-classes" onclick="rhTab('classes')" class="px-6 py-2.5 text-sm font-black rounded-xl transition-all text-gray-500 hover:text-gray-700">📚 Attribution des Classes</button>
            </div>

            <!-- TAB: COMPTES & ACCES -->
            <div id="rh-panel-comptes">
                <!-- Stats rapides -->
                <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                    ${['Direction','Enseignant','Préfet','Comptable'].map(role => {
                        const count = allComptes.filter(c => c.role === role).length;
                        const icons = { Direction:'crown', Enseignant:'graduation-cap', Préfet:'shield', Comptable:'calculator' };
                        return `<div class="glass-panel p-5 rounded-2xl border border-white/10 hover:translate-y-[-2px] transition-all">
                            <div class="flex items-center gap-3 mb-2">
                                <i data-lucide="${icons[role]}" class="w-5 h-5 ${role==='Direction'?'text-amber-500':role==='Enseignant'?'text-blue-500':role==='Préfet'?'text-purple-500':'text-green-500'}"></i>
                                <span class="text-xs font-black text-gray-400 uppercase tracking-widest">${role}</span>
                            </div>
                            <div class="text-3xl font-black dark:text-white">${count}</div>
                        </div>`;
                    }).join('')}
                </div>

                <!-- Table des comptes -->
                <div class="glass-panel p-8 rounded-[2.5rem] shadow-xl border border-white/20 overflow-x-auto">
                    <table class="w-full text-left">
                        <thead class="text-[10px] text-gray-400 uppercase font-black tracking-widest border-b dark:border-gray-700">
                            <tr>
                                <th class="pb-5">Membre du Personnel</th>
                                <th class="pb-5">Rôle</th>
                                <th class="pb-5">Login</th>
                                <th class="pb-5">Statut</th>
                                <th class="pb-5 text-center">Tableau de Bord</th>
                                <th class="pb-5 text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
                            ${allComptes.map(c => `
                                <tr class="hover:bg-[#112240]/50/50 dark:hover:bg-gray-800/30 transition-colors group">
                                    <td class="py-5">
                                        <div class="flex items-center gap-3">
                                            <div class="w-10 h-10 rounded-xl ${roleColors[c.role]||'bg-white/10 text-gray-600'} flex items-center justify-center font-black text-sm">${(c.prenom[0]||'')+(c.nom[0]||'')}</div>
                                            <div>
                                                <p class="font-bold dark:text-white">${c.prenom} ${c.nom}</p>
                                                <p class="text-xs text-gray-400">${c.email}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td class="py-5">
                                        <span class="px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider ${roleColors[c.role]||'bg-white/10 text-gray-600'}">${c.role}</span>
                                    </td>
                                    <td class="py-5 font-mono text-sm text-gray-600 dark:text-gray-300">${c.login}</td>
                                    <td class="py-5">
                                        <span class="px-3 py-1.5 rounded-full text-[10px] font-black uppercase ${c.statut==='Actif'?'bg-green-100 text-green-700':'bg-red-100 text-red-600'}">
                                            ${c.statut==='Actif'?'● Actif':'○ Inactif'}
                                        </span>
                                    </td>
                                    <td class="py-5 text-center">
                                        <button onclick="window.open('${dashboardLinks[c.role]||'/admin-dashboard.html'}','_blank')" class="px-4 py-2 bg-brand-50 dark:bg-brand-900/20 text-brand-600 border border-brand-200 dark:border-brand-700 rounded-xl text-xs font-black hover:bg-brand-100 transition-all flex items-center gap-1.5 mx-auto">
                                            <i data-lucide="external-link" class="w-3 h-3"></i> Ouvrir
                                        </button>
                                    </td>
                                    <td class="py-5">
                                        <div class="flex gap-2 justify-center">
                                            <button title="Modifier" onclick="alert('Modification du compte ${c.prenom} ${c.nom}')" class="p-2 text-gray-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-xl transition-all">
                                                <i data-lucide="edit" class="w-4 h-4"></i>
                                            </button>
                                            <button title="Réinitialiser mdp" onclick="alert('Mot de passe réinitialisé pour ${c.prenom} ${c.nom}')" class="p-2 text-gray-400 hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-900/20 rounded-xl transition-all">
                                                <i data-lucide="key" class="w-4 h-4"></i>
                                            </button>
                                            <button title="${c.statut==='Actif'?'Désactiver':'Activer'}" onclick="toggleStatut(${c.id})" class="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all"><i data-lucide="${c.statut==='Actif'?'user-x':'user-check'}" class="w-4 h-4"></i></button>
                                            ${c.statut !== 'Actif' ? `<button title="Valider le compte" onclick="validerCompte(${c.id})" class="p-2 text-gray-400 hover:text-green-500 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-xl transition-all"><i data-lucide="check-circle" class="w-4 h-4"></i></button>` : ''}
                                        </div>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- TAB: POINTAGES -->
            <div id="rh-panel-pointages" class="hidden">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                    ${['Présent','Retard','Absent'].map(s => {
                        const count = allPointages.filter(p => p.statut === s).length;
                        const colors = { Présent:'green', Retard:'amber', Absent:'red' };
                        return `<div class="glass-panel p-6 rounded-2xl border border-white/10 text-center">
                            <div class="text-3xl font-black text-${colors[s]}-500 mb-1">${count}</div>
                            <div class="text-xs font-black text-gray-400 uppercase tracking-widest">${s}</div>
                        </div>`;
                    }).join('')}
                </div>
                <div class="glass-panel p-4 sm:p-8 rounded-[2.5rem] shadow-xl border border-white/20 overflow-x-auto">
                    <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
                        <h3 class="font-black text-lg uppercase tracking-wider">Registre du ${new Date().toLocaleDateString('fr-FR')}</h3>
                        <div class="flex gap-3">
                            <button onclick="printRHReport()" class="px-5 py-2.5 bg-gray-800 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all flex items-center gap-2 border border-gray-600">
                                <i data-lucide="printer" class="w-4 h-4"></i> Imprimer Rapport
                            </button>
                            <button class="px-5 py-2.5 bg-gradient-to-r from-blue-500 to-blue-700 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all flex items-center gap-2">
                                <i data-lucide="qr-code" class="w-4 h-4"></i> Scanner Empreinte / QR
                            </button>
                        </div>
                    </div>
                    <table class="w-full text-left">
                        <thead class="text-[10px] text-gray-400 uppercase font-black tracking-widest border-b dark:border-gray-700">
                            <tr><th class="pb-5">Employé</th><th class="pb-5">Rôle</th><th class="pb-5">Arrivée</th><th class="pb-5">Statut</th><th class="pb-5 text-right">Action</th></tr>
                        </thead>
                        <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
                            ${allPointages.map(p => `
                                <tr class="hover:bg-[#112240]/50/50 dark:hover:bg-gray-800/30 transition-colors">
                                    <td class="py-4 font-bold dark:text-white">${p.nom}</td>
                                    <td class="py-4"><span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${roleColors[p.role]||'bg-white/10 text-gray-600'}">${p.role||'—'}</span></td>
                                    <td class="py-4 font-mono text-sm">${p.arrivee}</td>
                                    <td class="py-4"><span class="px-3 py-1.5 rounded-full text-xs font-black uppercase ${statutPColors[p.statut]||''}">${p.statut}</span></td>
                                    <td class="py-4 text-right">
                                        <button onclick="alert('Modification du pointage de ${p.nom}')" class="text-xs px-3 py-1.5 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-[#112240]/50 dark:hover:bg-gray-800 transition font-bold">Corriger</button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- TAB: ATTRIBUTION CLASSES -->
            <div id="rh-panel-classes" class="hidden">
                <div class="glass-panel p-8 rounded-[2.5rem] shadow-xl border border-white/20">
                    <h3 class="font-black text-lg uppercase tracking-wider mb-6 flex items-center gap-2">
                        <i data-lucide="book-open" class="w-6 h-6 text-brand-500"></i>
                        Attribution des Classes aux Enseignants
                    </h3>
                    <p class="text-sm text-gray-500 mb-8">L'administrateur définit quels cours chaque enseignant dispense. Ces informations apparaissent dans leur tableau de bord.</p>
                    <div class="space-y-4">
                        ${allComptes.filter(c => c.role === 'Enseignant').map(c => `
                            <div class="p-5 bg-[#112240]/50 dark:bg-gray-800/50 rounded-2xl border border-gray-200 dark:border-gray-700">
                                <div class="flex items-center justify-between mb-3">
                                    <div class="flex items-center gap-3">
                                        <div class="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-black text-sm">${(c.prenom[0]||'')+(c.nom[0]||'')}</div>
                                        <div>
                                            <p class="font-bold dark:text-white">${c.prenom} ${c.nom}</p>
                                            <p class="text-xs text-gray-400">${c.email}</p>
                                        </div>
                                    </div>
                                    <button onclick="alert('Classes sauvegardées pour ${c.prenom} ${c.nom}')" class="px-4 py-2 bg-brand-600 text-white font-bold rounded-xl text-xs hover:bg-brand-500 transition flex items-center gap-1.5">
                                        <i data-lucide="save" class="w-3.5 h-3.5"></i> Sauvegarder
                                    </button>
                                </div>
                                <div class="flex flex-wrap gap-2 mb-3">
                                    ${(c.classes||[]).map(cls => `
                                        <span class="px-3 py-1.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded-full text-xs font-bold flex items-center gap-1.5">
                                            ${cls} <button onclick="alert('Retirer ${cls} de ${c.prenom} ${c.nom}')" class="text-blue-400 hover:text-red-500">×</button>
                                        </span>
                                    `).join('')}
                                    ${(c.classes||[]).length === 0 ? '<span class="text-xs text-gray-400 italic">Aucune classe attribuée</span>' : ''}
                                </div>
                                <select onchange="alert('Classe \"' + this.value + '\" ajoutée à ${c.prenom} ${c.nom}'); this.value='';" class="w-full px-4 py-2.5 bg-[#112240]/80 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm dark:text-white outline-none focus:ring-2 focus:ring-brand-500">
                                    <option value="">+ Ajouter une classe / cours...</option>
                                    ${allClasses.map(cl => `<option value="${cl}">${cl}</option>`).join('')}
                                </select>
                            </div>
                        `).join('')}
                        ${allComptes.filter(c => c.role === 'Enseignant').length === 0 ? '<p class="text-center text-gray-400 italic py-10">Aucun enseignant enregistré pour cette institution.</p>' : ''}
                    </div>
                </div>
            </div>

            <!-- TAB: HIERARCHIE -->
            <div id="rh-panel-hierarchie" class="hidden">
                <div class="glass-panel p-10 rounded-[2.5rem] shadow-xl border border-white/20 min-h-[500px]">
                    <div class="mb-8 text-center">
                        <h3 class="font-black text-2xl uppercase tracking-widest text-brand-600 dark:text-brand-400">Organigramme Institutionnel</h3>
                        <p class="text-xs text-gray-500 font-bold uppercase mt-2">${db.ecoleActive}</p>
                    </div>
                    
                    <div class="flex flex-col items-center gap-8 relative pb-10">
                        ${db.ecoleActive === 'Harmonie' ? `
                            <!-- HARMONIE HIERARCHY -->
                            <div class="flex flex-col items-center relative">
                                <!-- Direction -->
                                ${allComptes.filter(c => c.role === 'Direction').map(c => `
                                    <div class="glass-panel px-6 py-4 rounded-2xl border-2 border-amber-500 z-10 w-64 text-center shadow-lg bg-amber-50 dark:bg-amber-900/20">
                                        <div class="w-12 h-12 mx-auto rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-black text-lg mb-2 shadow-inner">${c.prenom[0]}${c.nom[0]}</div>
                                        <p class="font-bold dark:text-white">${c.prenom} ${c.nom}</p>
                                        <p class="text-xs font-black text-amber-600 uppercase mt-1">Direction Générale</p>
                                    </div>
                                `).join('')}
                                <div class="h-8 w-0.5 bg-gray-300 dark:bg-gray-600 my-2"></div>
                                <!-- DP -->
                                ${allComptes.filter(c => c.role === 'DP').map(c => `
                                    <div class="glass-panel px-6 py-4 rounded-2xl border border-indigo-200 dark:border-indigo-800 z-10 w-64 text-center shadow-md bg-[#112240]/80 dark:bg-gray-800">
                                        <div class="w-10 h-10 mx-auto rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-black text-sm mb-2">${c.prenom[0]}${c.nom[0]}</div>
                                        <p class="font-bold dark:text-white">${c.prenom} ${c.nom}</p>
                                        <p class="text-xs font-black text-indigo-500 uppercase mt-1">Directeur Primaire</p>
                                    </div>
                                `).join('')}
                                <div class="h-8 w-0.5 bg-gray-300 dark:bg-gray-600 my-2"></div>
                                <!-- Sur Ecole -->
                                ${allComptes.filter(c => c.role === 'Sur école').map(c => `
                                    <div class="glass-panel px-6 py-4 rounded-2xl border border-cyan-200 dark:border-cyan-800 z-10 w-64 text-center shadow-sm bg-[#112240]/80 dark:bg-gray-800">
                                        <div class="w-10 h-10 mx-auto rounded-full bg-cyan-100 text-cyan-700 flex items-center justify-center font-black text-sm mb-2">${c.prenom[0]}${c.nom[0]}</div>
                                        <p class="font-bold dark:text-white">${c.prenom} ${c.nom}</p>
                                        <p class="text-xs font-black text-cyan-500 uppercase mt-1">Sur École</p>
                                    </div>
                                `).join('')}
                                <div class="h-8 w-0.5 bg-gray-300 dark:bg-gray-600 my-2"></div>
                                <!-- Enseignants -->
                                <div class="flex gap-4 flex-wrap justify-center mt-2 border-t-2 border-gray-300 dark:border-gray-600 pt-8 relative">
                                    <div class="absolute -top-1 left-1/2 w-0.5 h-8 bg-gray-300 dark:bg-gray-600 -translate-x-1/2 -mt-7"></div>
                                    ${allComptes.filter(c => c.role === 'Enseignant').map(c => `
                                        <div class="glass-panel px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 w-48 text-center bg-[#112240]/50 dark:bg-gray-800/50">
                                            <p class="font-bold text-sm dark:text-white truncate">${c.prenom} ${c.nom}</p>
                                            <p class="text-[10px] font-black text-gray-500 uppercase mt-1">Enseignant</p>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        ` : `
                            <!-- RETROUVAILLES HIERARCHY -->
                            <div class="flex flex-col items-center relative w-full">
                                <!-- Direction -->
                                ${allComptes.filter(c => c.role === 'Direction').map(c => `
                                    <div class="glass-panel px-6 py-4 rounded-2xl border-2 border-amber-500 z-10 w-64 text-center shadow-lg bg-amber-50 dark:bg-amber-900/20">
                                        <div class="w-12 h-12 mx-auto rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-black text-lg mb-2 shadow-inner">${c.prenom[0]}${c.nom[0]}</div>
                                        <p class="font-bold dark:text-white">${c.prenom} ${c.nom}</p>
                                        <p class="text-xs font-black text-amber-600 uppercase mt-1">Direction Générale</p>
                                    </div>
                                `).join('')}
                                <div class="h-8 w-0.5 bg-gray-300 dark:bg-gray-600 my-2"></div>
                                <!-- Prefet -->
                                ${allComptes.filter(c => c.role === 'Préfet').map(c => `
                                    <div class="glass-panel px-6 py-4 rounded-2xl border border-purple-300 dark:border-purple-700 z-10 w-64 text-center shadow-md bg-[#112240]/80 dark:bg-gray-800">
                                        <div class="w-10 h-10 mx-auto rounded-full bg-purple-100 text-purple-700 flex items-center justify-center font-black text-sm mb-2">${c.prenom[0]}${c.nom[0]}</div>
                                        <p class="font-bold dark:text-white">${c.prenom} ${c.nom}</p>
                                        <p class="text-xs font-black text-purple-500 uppercase mt-1">Préfet</p>
                                    </div>
                                `).join('')}
                                <div class="h-8 w-0.5 bg-gray-300 dark:bg-gray-600 my-2"></div>
                                
                                <div class="flex w-full max-w-3xl justify-around relative pt-4">
                                    <div class="absolute top-0 left-1/4 right-1/4 h-0.5 bg-gray-300 dark:bg-gray-600"></div>
                                    <div class="absolute top-0 left-1/4 w-0.5 h-4 bg-gray-300 dark:bg-gray-600"></div>
                                    <div class="absolute top-0 right-1/4 w-0.5 h-4 bg-gray-300 dark:bg-gray-600"></div>
                                    
                                    <!-- D.E -->
                                    <div class="flex flex-col items-center">
                                        ${allComptes.filter(c => c.role === 'D.E').map(c => `
                                            <div class="glass-panel px-4 py-3 rounded-xl border border-rose-200 dark:border-rose-800 z-10 w-48 text-center shadow-sm bg-[#112240]/80 dark:bg-gray-800">
                                                <p class="font-bold dark:text-white text-sm">${c.prenom} ${c.nom}</p>
                                                <p class="text-[10px] font-black text-rose-500 uppercase mt-1">Dir. des Études</p>
                                            </div>
                                        `).join('')}
                                    </div>
                                    
                                    <!-- D.D -->
                                    <div class="flex flex-col items-center">
                                        ${allComptes.filter(c => c.role === 'D.D').map(c => `
                                            <div class="glass-panel px-4 py-3 rounded-xl border border-fuchsia-200 dark:border-fuchsia-800 z-10 w-48 text-center shadow-sm bg-[#112240]/80 dark:bg-gray-800">
                                                <p class="font-bold dark:text-white text-sm">${c.prenom} ${c.nom}</p>
                                                <p class="text-[10px] font-black text-fuchsia-500 uppercase mt-1">Dir. de Discipline</p>
                                            </div>
                                        `).join('')}
                                    </div>
                                </div>
                                
                                <div class="w-full mt-10">
                                    <p class="text-center text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Corps Professoral</p>
                                    <div class="flex gap-4 flex-wrap justify-center">
                                        ${allComptes.filter(c => c.role === 'Enseignant').map(c => `
                                            <div class="glass-panel px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 w-48 text-center bg-[#112240]/50 dark:bg-gray-800/50">
                                                <p class="font-bold text-sm dark:text-white truncate">${c.prenom} ${c.nom}</p>
                                                <p class="text-[10px] font-black text-gray-500 uppercase mt-1">Enseignant</p>
                                            </div>
                                        `).join('')}
                                    </div>
                                </div>
                            </div>
                        `}
                    </div>
                </div>
            </div>

            <!-- MODAL CREATION COMPTE -->
            <div id="modal-create-compte" class="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 hidden flex items-center justify-center p-4">
                <div class="glass-panel bg-[#112240]/80 dark:bg-gray-900 rounded-[2.5rem] p-10 w-full max-w-lg shadow-2xl border border-white/20">
                    <div class="flex items-center justify-between mb-8">
                        <h3 class="text-xl font-black dark:text-white uppercase tracking-tighter">Créer un Compte Personnel</h3>
                        <button onclick="document.getElementById('modal-create-compte').classList.add('hidden')" class="p-2 hover:bg-white/10 dark:hover:bg-gray-800 rounded-xl transition">
                            <i data-lucide="x" class="w-5 h-5"></i>
                        </button>
                    </div>
                    <form class="space-y-4" onsubmit="createCompte(event)">
                        <div class="grid grid-cols-2 gap-4">
                            <div><label class="premium-label">Prénom *</label><input id="new-prenom" type="text" class="premium-input" placeholder="Ex: Paul" required></div>
                            <div><label class="premium-label">Nom *</label><input id="new-nom" type="text" class="premium-input" placeholder="Ex: BAYA" required></div>
                        </div>
                        <div><label class="premium-label">Email *</label><input id="new-email" type="email" class="premium-input" placeholder="prenom.nom@ecole.cd" required></div>
                        
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="premium-label">Institution *</label>
                                <select id="new-ecole" class="premium-select" onchange="updateRoleOptions()">
                                    <option value="Harmonie" ${db.ecoleActive === 'Harmonie' ? 'selected' : ''}>C.S. Harmonie</option>
                                    <option value="Retrouvailles" ${db.ecoleActive === 'Retrouvailles' ? 'selected' : ''}>G.S. Retrouvailles</option>
                                </select>
                            </div>
                            <div>
                                <label class="premium-label">Rôle / Fonction *</label>
                                <select id="new-role" class="premium-select">
                                    <!-- Rempli dynamiquement -->
                                </select>
                            </div>
                        </div>
                        
                        <div><label class="premium-label">Mot de passe temporaire *</label><input id="new-pwd" type="password" class="premium-input" placeholder="••••••••" required></div>
                        <div class="pt-4 flex gap-3">
                            <button type="button" onclick="document.getElementById('modal-create-compte').classList.add('hidden')" class="flex-1 py-3 border border-gray-200 dark:border-gray-700 rounded-xl font-bold hover:bg-[#112240]/50 dark:hover:bg-gray-800 transition">Annuler</button>
                            <button type="submit" class="flex-1 py-3 premium-btn rounded-xl font-black">Créer le Compte</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        window.updateRoleOptions = function() {
            const ecole = document.getElementById('new-ecole').value;
            const roleSelect = document.getElementById('new-role');
            if(!roleSelect) return;
            
            let options = [];
            if (ecole === 'Harmonie') {
                options = ['Direction', 'DP', 'Sur école', 'Enseignant', 'Comptable', 'Réceptionniste', 'Technicien de l\'école', 'Nettoyeuse'];
            } else {
                options = ['Direction', 'Préfet', 'D.E', 'D.D', 'Enseignant', 'Comptable', 'Réceptionniste', 'Technicien de l\'école', 'Nettoyeuse'];
            }
            
            roleSelect.innerHTML = options.map(o => `<option value="${o}">${o}</option>`).join('');
        };
        
        // Init options on open
        setTimeout(updateRoleOptions, 100);

        // Tabs logic
        window.rhTab = function(tab) {
            ['comptes','pointages','classes','hierarchie'].forEach(t => {
                document.getElementById('rh-panel-' + t).classList.toggle('hidden', t !== tab);
                const btn = document.getElementById('rh-tab-' + t);
                if (btn) {
                    btn.className = t === tab
                        ? 'px-6 py-2.5 text-sm font-black rounded-xl transition-all bg-[#112240]/80 dark:bg-gray-700 shadow-md text-brand-600'
                        : 'px-6 py-2.5 text-sm font-black rounded-xl transition-all text-gray-500 hover:text-gray-700 dark:hover:text-gray-300';
                }
            });
        };

        window.toggleStatut = function(id) {
            let hrUsers = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
            const user = hrUsers.find(u => u.id === id);
            if (user) {
                user.statut = user.statut === 'Actif' ? 'Inactif' : 'Actif';
                localStorage.setItem('hr_users_db_v2', JSON.stringify(hrUsers));
            }
            const compte = db.rh.comptes.find(c => c.id === id);
            if (compte) {
                compte.statut = compte.statut === 'Actif' ? 'Inactif' : 'Actif';
                saveDb();
            }
            renderRH();
        };

        window.printRHReport = function() {
            const printContent = document.querySelector('#rh-panel-pointages table').outerHTML;
            const today = new Date().toLocaleDateString('fr-FR');
            const printWindow = window.open('', '', 'height=600,width=800');
            printWindow.document.write('<html><head><title>Rapport de Présence - ' + today + '</title>');
            printWindow.document.write('<style>');
            printWindow.document.write('body { font-family: Arial, sans-serif; padding: 20px; }');
            printWindow.document.write('table { width: 100%; border-collapse: collapse; margin-top: 20px; }');
            printWindow.document.write('th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }');
            printWindow.document.write('th { background-color: #f2f2f2; }');
            printWindow.document.write('h2 { text-align: center; }');
            printWindow.document.write('</style></head><body>');
            printWindow.document.write('<h2>Registre de Présence du ' + today + '</h2>');
            printWindow.document.write(printContent);
            printWindow.document.write('</body></html>');
            printWindow.document.close();
            printWindow.focus();
            setTimeout(() => {
                printWindow.print();
                printWindow.close();
            }, 500);
        };

        window.createCompte = async function(e) {
            e.preventDefault();
            const prenom = document.getElementById('new-prenom').value;
            const nom = document.getElementById('new-nom').value;
            const email = (document.getElementById('new-email').value || '').toLowerCase().trim();
            const role = document.getElementById('new-role').value;
            const ecole = document.getElementById('new-ecole').value;
            const newId = Date.now() + Math.floor(Math.random() * 1000);
            const login = prenom[0].toUpperCase() + '.' + nom.toUpperCase();

            // Enregistrement dans hr_users_db_v2
            let hrUsers = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
            hrUsers.unshift({
                id: newId,
                nom,
                prenom,
                email,
                role,
                ecole,
                statut: 'Actif',
                password: '123',
                login,
                classes: [],
                phone: '',
                faceDescriptor: null
            });
            localStorage.setItem('hr_users_db_v2', JSON.stringify(hrUsers));

            // Sync API Neon
            try {
                await fetch('/api/utilisateurs', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ nom, prenom, email, role, ecole, password: '123' })
                });
            } catch (err) {}

            db.rh.comptes.unshift({ id: newId, nom, prenom, role, statut: 'Actif', ecole: ecole, email, classes: [], login, password: '123' });
            saveDb();
            document.getElementById('modal-create-compte').classList.add('hidden');
            renderRH();
            if (window.lucide) lucide.createIcons();
        };

        const btnAddCompte = document.getElementById('btn-add-compte');
        if (btnAddCompte) btnAddCompte.onclick = () => document.getElementById('modal-create-compte').classList.remove('hidden');
    }

    function renderCommunication() {
        const inst = db.institutions[db.ecoleActive];
        const templates = [
            { id: 'ret', label: '📅 Rappel Retard Frais Scolaires', body: 'Cher(e) Parent, nous vous informons que des frais scolaires restent impayés pour votre enfant. Merci de vous présenter au secrétariat. — Direction ' + db.ecoleActive },
            { id: 'abs', label: '⚠️ Alerte Absence Injustifiée', body: 'Cher(e) Parent, votre enfant a été absent(e) sans justification. Merci de contacter la Direction dans les 48h. — ' + db.ecoleActive },
            { id: 'exam', label: '📝 Rappel Examens EPST / EXETAT', body: 'Cher(e) Parent, les examens de fin d\'année commencent le [DATE]. Assurez-vous que votre enfant est prêt(e). — Direction ' + db.ecoleActive },
            { id: 'bul', label: '📊 Bulletin disponible en ligne', body: 'Cher(e) Parent, le bulletin du 2ème trimestre de votre enfant est disponible sur le portail HR. Connectez-vous sur hr-ecole.cd — Direction' },
            { id: 'reu', label: '🏫 Réunion des Parents d\'Élèves', body: 'Cher(e) Parent, une réunion générale est organisée le [DATE] à [HEURE]. Votre présence est fortement souhaitée. — Direction ' + db.ecoleActive },
        ];

        ui.content.innerHTML = `
            <div class="mb-8">
                <h2 class="text-3xl font-black dark:text-white uppercase tracking-tighter">Communication SMS & WhatsApp</h2>
                <p class="text-xs text-gray-400 font-bold mt-1 uppercase tracking-widest">${db.ecoleActive} — Plateforme de Communication Parentale EPST</p>
            </div>

            <!-- Stats Bar -->
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <div class="glass-panel p-5 rounded-2xl border border-white/10 text-center">
                    <div class="text-3xl font-black text-purple-400 mb-1">${inst.comms.smsEnvoyes}</div>
                    <div class="text-[10px] font-black text-gray-400 uppercase tracking-widest">SMS ce mois</div>
                </div>
                <div class="glass-panel p-5 rounded-2xl border border-white/10 text-center">
                    <div class="text-3xl font-black text-green-400 mb-1">${inst.comms.whatsappEnvoyes}</div>
                    <div class="text-[10px] font-black text-gray-400 uppercase tracking-widest">WhatsApp envoyés</div>
                </div>
                <div class="glass-panel p-5 rounded-2xl border border-white/10 text-center">
                    <div class="text-3xl font-black text-amber-400 mb-1">98%</div>
                    <div class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Taux de livraison</div>
                </div>
                <div class="glass-panel p-5 rounded-2xl border border-white/10 text-center">
                    <div class="text-3xl font-black text-blue-400 mb-1">${inst.pedagogie.eleves.length}</div>
                    <div class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Parents contactables</div>
                </div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <!-- Composer -->
                <div class="lg:col-span-2 glass-panel p-8 rounded-[2.5rem] shadow-xl border border-white/10">
                    <h3 class="font-black text-lg uppercase tracking-wider mb-6 flex items-center gap-2">
                        <i data-lucide="send" class="w-5 h-5 text-purple-400"></i> Composer un Message
                    </h3>

                    <!-- Channel Selector -->
                    <div class="flex bg-white/5 p-1 rounded-xl mb-6 border border-white/10">
                        <button id="ch-sms" onclick="switchChannel('sms')" class="flex-1 py-2 text-xs font-black rounded-lg bg-purple-600 text-white shadow transition">📱 SMS</button>
                        <button id="ch-wa" onclick="switchChannel('wa')" class="flex-1 py-2 text-xs font-black rounded-lg text-gray-400 hover:text-white transition">💬 WhatsApp</button>
                        <button id="ch-both" onclick="switchChannel('both')" class="flex-1 py-2 text-xs font-black rounded-lg text-gray-400 hover:text-white transition">📡 SMS + WhatsApp</button>
                    </div>

                    <!-- Templates -->
                    <div class="mb-5">
                        <label class="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2">Templates Prédéfinis EPST</label>
                        <select id="comm-template" onchange="loadTemplate()" class="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-purple-500">
                            <option value="">Choisir un template...</option>
                            ${templates.map(t => `<option value="${t.id}">${t.label}</option>`).join('')}
                        </select>
                    </div>

                    <!-- Target -->
                    <div class="mb-5">
                        <label class="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2">Cible</label>
                        <select id="comm-target" class="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-purple-500">
                            <option value="tous">🌐 Tous les parents — ${db.ecoleActive}</option>
                            ${inst.pedagogie.classes.map(c => `<option value="${c}">Classe : ${c}</option>`).join('')}
                        </select>
                    </div>

                    <!-- Message Body -->
                    <div class="mb-5">
                        <label class="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2">Corps du message <span id="char-count" class="text-gray-500 font-normal normal-case">(0 / 160 car.)</span></label>
                        <textarea id="comm-body" rows="4" oninput="updateCharCount()" placeholder="Saisissez votre message ici..." class="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-gray-500 outline-none focus:border-purple-500 resize-none"></textarea>
                    </div>

                    <!-- Schedule Option -->
                    <div class="mb-6 p-4 bg-blue-500/10 border border-blue-500/20 rounded-xl flex items-center justify-between">
                        <div>
                            <p class="text-xs font-bold text-blue-300">📆 Planifier l'envoi</p>
                            <p class="text-[10px] text-gray-400">Programmer l'envoi automatique à une heure précise</p>
                        </div>
                        <div class="flex items-center gap-2">
                            <input type="datetime-local" class="text-xs bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-gray-300 outline-none">
                        </div>
                    </div>

                    <button onclick="sendCampaign()" class="w-full py-4 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-500 hover:to-purple-600 text-white font-black rounded-xl shadow-lg flex items-center justify-center gap-2 transition">
                        <i data-lucide="send" class="w-5 h-5"></i> Envoyer la Campagne
                    </button>
                </div>

                <!-- Right Panel: Automation + History -->
                <div class="space-y-6">
                    <!-- Automation Toggles -->
                    <div class="glass-panel p-6 rounded-2xl border border-white/10">
                        <h4 class="font-black text-sm uppercase tracking-wider mb-4 flex items-center gap-2">
                            <i data-lucide="zap" class="w-4 h-4 text-amber-400"></i> Automatisations EPST
                        </h4>
                        <div class="space-y-4">
                            <div class="flex items-center justify-between">
                                <div>
                                    <p class="text-xs font-bold text-gray-200">SMS Rappel Retard</p>
                                    <p class="text-[10px] text-gray-400">Chaque lundi à 8h00</p>
                                </div>
                                <button onclick="toggleAuto('smsRetard', this)" class="w-10 h-5 rounded-full relative transition-all ${db.commsGlobal.autoSmsRetard ? 'bg-purple-600' : 'bg-gray-600'}" id="toggle-smsRetard">
                                    <span class="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${db.commsGlobal.autoSmsRetard ? 'left-5' : 'left-0.5'}"></span>
                                </button>
                            </div>
                            <div class="flex items-center justify-between">
                                <div>
                                    <p class="text-xs font-bold text-gray-200">WhatsApp Rappel Examen</p>
                                    <p class="text-[10px] text-gray-400">J-3 avant chaque période</p>
                                </div>
                                <button onclick="toggleAuto('autoWaRappel', this)" class="w-10 h-5 rounded-full relative transition-all ${db.commsGlobal.autoWaRappel ? 'bg-green-600' : 'bg-gray-600'}" id="toggle-autoWaRappel">
                                    <span class="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${db.commsGlobal.autoWaRappel ? 'left-5' : 'left-0.5'}"></span>
                                </button>
                            </div>
                            <div class="flex items-center justify-between">
                                <div>
                                    <p class="text-xs font-bold text-gray-200">Alerte Absence Auto</p>
                                    <p class="text-[10px] text-gray-400">Après 2 absences consécutives</p>
                                </div>
                                <button class="w-10 h-5 rounded-full relative transition-all bg-amber-600">
                                    <span class="absolute top-0.5 left-5 h-4 w-4 rounded-full bg-white shadow"></span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- Send History -->
                    <div class="glass-panel p-6 rounded-2xl border border-white/10">
                        <h4 class="font-black text-sm uppercase tracking-wider mb-4">Historique des Envois</h4>
                        <div class="space-y-3 max-h-64 overflow-y-auto pr-1">
                            <div class="p-3 bg-white/5 border border-white/5 rounded-xl">
                                <p class="text-xs font-bold text-gray-200">SMS Rappel Frais — Tous</p>
                                <p class="text-[10px] text-gray-400">Envoyé à 47 parents • Il y a 3 jours</p>
                                <span class="text-[10px] text-green-400 font-bold">✓ Livré 100%</span>
                            </div>
                            <div class="p-3 bg-white/5 border border-white/5 rounded-xl">
                                <p class="text-xs font-bold text-gray-200">WhatsApp — Alerte Examens</p>
                                <p class="text-[10px] text-gray-400">Envoyé à 3ème Humanités • Il y a 1 semaine</p>
                                <span class="text-[10px] text-green-400 font-bold">✓ Livré 98%</span>
                            </div>
                            <div class="p-3 bg-white/5 border border-white/5 rounded-xl">
                                <p class="text-xs font-bold text-gray-200">SMS — Réunion Parents</p>
                                <p class="text-[10px] text-gray-400">Envoyé à 52 parents • Il y a 2 semaines</p>
                                <span class="text-[10px] text-amber-400 font-bold">⚠ Livré 91%</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // JS for communication module
        const tmplData = {};
        templates.forEach(t => tmplData[t.id] = t.body);

        window.loadTemplate = function() {
            const sel = document.getElementById('comm-template');
            const body = document.getElementById('comm-body');
            if (sel && body && tmplData[sel.value]) {
                body.value = tmplData[sel.value];
                updateCharCount();
            }
        };

        window.updateCharCount = function() {
            const body = document.getElementById('comm-body');
            const counter = document.getElementById('char-count');
            if (body && counter) counter.textContent = `(${body.value.length} / 160 car.)`;
        };

        window.switchChannel = function(ch) {
            ['sms','wa','both'].forEach(c => {
                const btn = document.getElementById('ch-' + c);
                if (btn) btn.className = c === ch
                    ? 'flex-1 py-2 text-xs font-black rounded-lg bg-purple-600 text-white shadow transition'
                    : 'flex-1 py-2 text-xs font-black rounded-lg text-gray-400 hover:text-white transition';
            });
        };

        window.toggleAuto = function(key, btn) {
            db.commsGlobal[key] = !db.commsGlobal[key];
            saveDb();
            renderCommunication();
        };

        window.sendCampaign = function() {
            const target = document.getElementById('comm-target')?.value || 'tous';
            const body = document.getElementById('comm-body')?.value;
            if (!body || !body.trim()) { alert('Veuillez rédiger un message avant d\'envoyer.'); return; }
            alert(`✅ Campagne envoyée avec succès à : ${target}\n\nMessage : ${body.substring(0, 80)}...`);
            inst.comms.smsEnvoyes += 15;
            saveDb();
            renderCommunication();
        };
    }

    function renderCoffreFort() {
        const docs = [
            { name: 'Palmarès EXETAT 2025', type: 'pdf', size: '2.4 Mo', date: '2025-07-15', category: 'Académique', secured: true },
            { name: 'Rapport Financier Annuel 2025', type: 'xlsx', size: '1.8 Mo', date: '2025-08-01', category: 'Finance', secured: true },
            { name: 'Registre des Enseignants', type: 'pdf', size: '0.9 Mo', date: '2026-01-10', category: 'RH', secured: false },
            { name: 'Statuts & Agréments EPST', type: 'pdf', size: '3.1 Mo', date: '2024-09-01', category: 'Administratif', secured: true },
            { name: 'Correspondances PROVED', type: 'pdf', size: '0.5 Mo', date: '2026-05-18', category: 'Administratif', secured: false },
            { name: 'Bulletins Trimestre 1 (ZIP)', type: 'zip', size: '15.2 Mo', date: '2026-03-30', category: 'Académique', secured: true },
        ];
        const catColors = { Académique: 'bg-blue-500/20 text-blue-400 border-blue-500/30', Finance: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30', RH: 'bg-amber-500/20 text-amber-400 border-amber-500/30', Administratif: 'bg-purple-500/20 text-purple-400 border-purple-500/30' };
        const typeIcons = { pdf: 'file-text', xlsx: 'sheet', zip: 'archive', doc: 'file' };

        ui.content.innerHTML = `
            <div class="mb-8 flex justify-between items-end">
                <div>
                    <h2 class="text-3xl font-black dark:text-white uppercase tracking-tighter">Coffre-fort Numérique</h2>
                    <p class="text-xs text-gray-400 font-bold mt-1 uppercase tracking-widest">Archives sécurisées — ${db.ecoleActive}</p>
                </div>
                <div class="flex items-center gap-3">
                    <span class="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs font-bold text-emerald-400">
                        <i data-lucide="shield-check" class="w-3.5 h-3.5"></i> Chiffrement AES-256
                    </span>
                    <button onclick="document.getElementById('unlock-zone').classList.toggle('hidden')" class="px-4 py-2 bg-amber-500/20 border border-amber-500/30 text-amber-400 font-bold rounded-xl text-xs hover:bg-amber-500/30 transition flex items-center gap-1.5">
                        <i data-lucide="key" class="w-3.5 h-3.5"></i> Déverrouiller
                    </button>
                </div>
            </div>

            <!-- Unlock Panel -->
            <div id="unlock-zone" class="hidden mb-6">
                <div class="p-6 glass-panel rounded-2xl border border-amber-500/20 bg-amber-500/5">
                    <p class="text-xs font-black text-amber-400 uppercase tracking-wider mb-3">Authentification Requise — Coffre-fort</p>
                    <div class="flex gap-3">
                        <input type="password" id="vault-pwd" placeholder="Mot de passe Maître" class="flex-1 px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-gray-500 outline-none focus:border-amber-500">
                        <button onclick="unlockVault()" class="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-gray-950 font-black rounded-xl text-sm transition">Confirmer</button>
                    </div>
                </div>
            </div>

            <!-- Stats -->
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div class="glass-panel p-5 rounded-2xl border border-white/10 text-center">
                    <div class="text-2xl font-black text-white mb-1">${docs.length}</div>
                    <div class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Documents</div>
                </div>
                <div class="glass-panel p-5 rounded-2xl border border-white/10 text-center">
                    <div class="text-2xl font-black text-amber-400 mb-1">${docs.filter(d => d.secured).length}</div>
                    <div class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Sécurisés</div>
                </div>
                <div class="glass-panel p-5 rounded-2xl border border-white/10 text-center">
                    <div class="text-2xl font-black text-emerald-400 mb-1">Auto</div>
                    <div class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Sauvegarde</div>
                </div>
                <div class="glass-panel p-5 rounded-2xl border border-white/10 text-center">
                    <div class="text-2xl font-black text-blue-400 mb-1">24.9 Mo</div>
                    <div class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Stockage utilisé</div>
                </div>
            </div>

            <!-- Document Grid -->
            <div class="glass-panel p-8 rounded-[2.5rem] shadow-xl border border-white/10">
                <div class="flex items-center justify-between mb-6">
                    <h3 class="font-black text-lg uppercase tracking-wider flex items-center gap-2">
                        <i data-lucide="archive" class="w-5 h-5 text-amber-400"></i> Documents & Archives
                    </h3>
                    <button class="px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl text-xs transition flex items-center gap-1.5">
                        <i data-lucide="upload" class="w-3.5 h-3.5"></i> Déposer un fichier
                    </button>
                </div>
                <div class="space-y-3">
                    ${docs.map(d => `
                        <div class="flex items-center gap-4 p-4 bg-white/5 border border-white/5 rounded-xl hover:bg-white/10 transition group">
                            <div class="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                                <i data-lucide="${typeIcons[d.type] || 'file'}" class="w-5 h-5 text-gray-300"></i>
                            </div>
                            <div class="flex-1 min-w-0">
                                <p class="text-sm font-bold text-white truncate">${d.name}</p>
                                <p class="text-[10px] text-gray-400 mt-0.5">${d.size} • ${d.date}</p>
                            </div>
                            <span class="px-2.5 py-1 text-[10px] font-black rounded-full border ${catColors[d.category] || 'bg-white/10 text-gray-400 border-white/10'} uppercase">${d.category}</span>
                            ${d.secured ? '<span class="text-amber-400 text-[10px] font-black flex items-center gap-0.5"><i data-lucide="lock" class="w-3 h-3"></i> Sécurisé</span>' : ''}
                            <div class="flex gap-1 opacity-0 group-hover:opacity-100 transition">
                                <button onclick="alert('Téléchargement de: ${d.name}')" class="p-1.5 text-gray-400 hover:text-white bg-white/10 rounded-lg" title="Télécharger">
                                    <i data-lucide="download" class="w-3.5 h-3.5"></i>
                                </button>
                                <button onclick="alert('Suppression de: ${d.name}')" class="p-1.5 text-gray-400 hover:text-red-400 bg-white/10 rounded-lg" title="Supprimer">
                                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                                </button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;

        window.unlockVault = function() {
            const pwd = document.getElementById('vault-pwd')?.value;
            if (pwd === 'admin123' || pwd === 'password') {
                alert('✅ Coffre-fort déverrouillé ! Accès aux archives sensibles accordé.');
                document.getElementById('unlock-zone').classList.add('hidden');
            } else {
                alert('❌ Mot de passe incorrect. Tentative enregistrée dans le journal de sécurité.');
            }
        };
    }

    // ==========================================
    // RENDER: DOSSIER 360
    // ==========================================
    // RENDER: SUIVI DIRECTION
    // ==========================================
    function renderSuiviDirection() {
        const journal = (db.rh.journalDirection || []).filter(j => j.ecole === db.ecoleActive);
        const comptes = db.rh.comptes.filter(c => c.ecole === db.ecoleActive);
        const pointages = db.rh.pointages.filter(p => p.ecole === db.ecoleActive);

        const typeColors = {
            success: { bg: 'bg-green-100 dark:bg-green-900/20', icon: 'check-circle', iconColor: 'text-green-600', badge: 'bg-green-100 text-green-700' },
            info:    { bg: 'bg-blue-100 dark:bg-blue-900/20',  icon: 'info',         iconColor: 'text-blue-600',  badge: 'bg-blue-100 text-blue-700' },
            warning: { bg: 'bg-amber-100 dark:bg-amber-900/20', icon: 'alert-triangle', iconColor: 'text-amber-600', badge: 'bg-amber-100 text-amber-700' },
            error:   { bg: 'bg-red-100 dark:bg-red-900/20',   icon: 'x-circle',      iconColor: 'text-red-600',   badge: 'bg-red-100 text-red-700' }
        };

        const presenceRate = pointages.length > 0
            ? Math.round((pointages.filter(p => p.statut === 'Présent').length / pointages.length) * 100)
            : 0;

        ui.content.innerHTML = `
            <div class="mb-8 flex items-end justify-between">
                <div>
                    <h2 class="text-3xl font-black dark:text-white uppercase tracking-tighter">Suivi de la Direction</h2>
                    <p class="text-xs text-gray-500 font-bold mt-1 uppercase tracking-widest">${db.ecoleActive} — Audit, activités et performance du personnel</p>
                </div>
                <div class="flex items-center gap-2 px-4 py-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl">
                    <div class="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                    <span class="text-xs font-black text-green-700 dark:text-green-400">Surveillance Active</span>
                </div>
            </div>

            <!-- KPIs Suivi -->
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <div class="glass-panel p-6 rounded-2xl border border-white/10">
                    <div class="flex items-center gap-3 mb-3">
                        <div class="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                            <i data-lucide="users" class="w-5 h-5 text-blue-500"></i>
                        </div>
                        <span class="text-xs font-black text-gray-400 uppercase tracking-widest">Personnel Actif</span>
                    </div>
                    <div class="text-3xl font-black dark:text-white">${comptes.filter(c => c.statut === 'Actif').length}</div>
                    <div class="text-xs text-gray-400 mt-1">sur ${comptes.length} total</div>
                </div>
                <div class="glass-panel p-6 rounded-2xl border border-white/10">
                    <div class="flex items-center gap-3 mb-3">
                        <div class="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center">
                            <i data-lucide="trending-up" class="w-5 h-5 text-green-500"></i>
                        </div>
                        <span class="text-xs font-black text-gray-400 uppercase tracking-widest">Taux Présence</span>
                    </div>
                    <div class="text-3xl font-black dark:text-white">${presenceRate}<span class="text-base font-normal text-gray-400">%</span></div>
                    <div class="text-xs text-gray-400 mt-1">Aujourd'hui</div>
                </div>
                <div class="glass-panel p-6 rounded-2xl border border-white/10">
                    <div class="flex items-center gap-3 mb-3">
                        <div class="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
                            <i data-lucide="clock" class="w-5 h-5 text-amber-500"></i>
                        </div>
                        <span class="text-xs font-black text-gray-400 uppercase tracking-widest">Retards</span>
                    </div>
                    <div class="text-3xl font-black text-amber-500">${pointages.filter(p => p.statut === 'Retard').length}</div>
                    <div class="text-xs text-gray-400 mt-1">Ce matin</div>
                </div>
                <div class="glass-panel p-6 rounded-2xl border border-white/10">
                    <div class="flex items-center gap-3 mb-3">
                        <div class="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
                            <i data-lucide="activity" class="w-5 h-5 text-purple-500"></i>
                        </div>
                        <span class="text-xs font-black text-gray-400 uppercase tracking-widest">Actions Journal</span>
                    </div>
                    <div class="text-3xl font-black dark:text-white">${journal.length}</div>
                    <div class="text-xs text-gray-400 mt-1">Enregistrées</div>
                </div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">

                <!-- Journal d'activités (timeline) -->
                <div class="lg:col-span-2 glass-panel p-8 rounded-[2.5rem] shadow-xl border border-white/20">
                    <div class="flex items-center justify-between mb-6">
                        <h3 class="font-black text-lg uppercase tracking-wider flex items-center gap-2">
                            <i data-lucide="activity" class="w-5 h-5 text-brand-500"></i>
                            Journal d'Activité — Direction
                        </h3>
                        <span class="text-xs text-gray-400 font-bold">Temps réel</span>
                    </div>

                    <div class="relative">
                        <div class="absolute left-5 top-0 bottom-0 w-0.5 bg-white/10 dark:bg-gray-700"></div>
                        <div class="space-y-4">
                            ${journal.length === 0
                                ? '<p class="text-center text-gray-400 italic py-10 ml-10">Aucune activité enregistrée.</p>'
                                : journal.map(j => {
                                    const t = typeColors[j.type] || typeColors.info;
                                    return `
                                    <div class="flex gap-4 relative">
                                        <div class="w-10 h-10 rounded-full ${t.bg} flex items-center justify-center flex-shrink-0 z-10 border-2 border-white dark:border-gray-900">
                                            <i data-lucide="${t.icon}" class="w-4 h-4 ${t.iconColor}"></i>
                                        </div>
                                        <div class="flex-1 p-4 bg-[#112240]/50 dark:bg-gray-800/50 rounded-2xl border border-gray-100 dark:border-gray-700 hover:shadow-md transition-shadow">
                                            <div class="flex items-start justify-between gap-2">
                                                <div>
                                                    <p class="font-black text-sm dark:text-white">${j.action}</p>
                                                    <p class="text-xs text-gray-500 mt-1">${j.detail}</p>
                                                </div>
                                                <div class="text-right flex-shrink-0">
                                                    <p class="text-[10px] font-mono text-gray-400">${j.heure}</p>
                                                    <p class="text-[10px] text-gray-400">${j.date}</p>
                                                </div>
                                            </div>
                                            <div class="flex items-center gap-2 mt-3">
                                                <div class="w-5 h-5 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-[9px] font-black">${j.auteur[0]}</div>
                                                <span class="text-[11px] font-bold text-gray-500">${j.auteur}</span>
                                                <span class="px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${t.badge}">${j.type}</span>
                                            </div>
                                        </div>
                                    </div>`;
                                }).join('')
                            }
                        </div>
                    </div>
                </div>

                <!-- Panel droite: Performance + Alertes -->
                <div class="space-y-6">

                    <!-- Performance par rôle -->
                    <div class="glass-panel p-6 rounded-2xl border border-white/10">
                        <h4 class="font-black uppercase tracking-wider text-sm mb-5 flex items-center gap-2">
                            <i data-lucide="bar-chart-3" class="w-4 h-4 text-brand-500"></i> Performance du Jour
                        </h4>
                        <div class="space-y-4">
                            ${['Direction','Enseignant','Préfet','Comptable'].map(role => {
                                const rolePointages = pointages.filter(p => p.role === role);
                                const present = rolePointages.filter(p => p.statut === 'Présent').length;
                                const total = rolePointages.length;
                                const pct = total > 0 ? Math.round((present/total)*100) : 0;
                                const colors = { Direction:'amber', Enseignant:'blue', Préfet:'purple', Comptable:'green' };
                                const c = colors[role] || 'gray';
                                return `
                                <div>
                                    <div class="flex justify-between items-center mb-1.5">
                                        <span class="text-xs font-bold text-gray-600 dark:text-gray-300">${role}</span>
                                        <span class="text-xs font-black text-${c}-600">${pct}%</span>
                                    </div>
                                    <div class="h-2 bg-white/10 dark:bg-gray-700 rounded-full overflow-hidden">
                                        <div class="h-full bg-${c}-500 rounded-full transition-all duration-500" style="width:${pct}%"></div>
                                    </div>
                                    <div class="text-[10px] text-gray-400 mt-1">${present}/${total} présents</div>
                                </div>`;
                            }).join('')}
                        </div>
                    </div>

                    <!-- Alertes -->
                    <div class="glass-panel p-6 rounded-2xl border border-white/10">
                        <h4 class="font-black uppercase tracking-wider text-sm mb-5 flex items-center gap-2">
                            <i data-lucide="alert-triangle" class="w-4 h-4 text-amber-500"></i> Alertes Admin
                        </h4>
                        <div class="space-y-3">
                            ${pointages.filter(p => p.statut === 'Absent').length > 0 ? `
                                <div class="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl">
                                    <p class="text-xs font-black text-red-700 dark:text-red-400">🔴 ${pointages.filter(p=>p.statut==='Absent').length} absence(s) non justifiée(s) aujourd'hui</p>
                                    <p class="text-[10px] text-red-500 mt-1">${pointages.filter(p=>p.statut==='Absent').map(p=>p.nom).join(', ')}</p>
                                </div>` : ''}
                            ${pointages.filter(p => p.statut === 'Retard').length > 0 ? `
                                <div class="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
                                    <p class="text-xs font-black text-amber-700 dark:text-amber-400">🟡 ${pointages.filter(p=>p.statut==='Retard').length} retard(s) enregistré(s)</p>
                                    <p class="text-[10px] text-amber-500 mt-1">${pointages.filter(p=>p.statut==='Retard').map(p=>p.nom).join(', ')}</p>
                                </div>` : ''}
                            <div class="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl">
                                <p class="text-xs font-black text-green-700 dark:text-green-400">✅ Système de surveillance actif</p>
                                <p class="text-[10px] text-green-500 mt-1">Toutes les activités sont enregistrées</p>
                            </div>
                        </div>
                    </div>

                    <!-- Actions rapides admin -->
                    <div class="glass-panel p-6 rounded-2xl border border-white/10">
                        <h4 class="font-black uppercase tracking-wider text-sm mb-4 flex items-center gap-2">
                            <i data-lucide="zap" class="w-4 h-4 text-brand-500"></i> Actions Rapides
                        </h4>
                        <div class="space-y-2">
                            <button onclick="alert('Rapport exporté !')" class="w-full flex items-center gap-3 p-3 bg-[#112240]/50 dark:bg-gray-800/50 rounded-xl hover:bg-brand-50 dark:hover:bg-brand-900/20 transition text-left group">
                                <i data-lucide="download" class="w-4 h-4 text-gray-400 group-hover:text-brand-600"></i>
                                <span class="text-xs font-bold text-gray-600 dark:text-gray-300 group-hover:text-brand-600">Exporter le journal PDF</span>
                            </button>
                            <button onclick="alert('Rapport envoyé par email !')" class="w-full flex items-center gap-3 p-3 bg-[#112240]/50 dark:bg-gray-800/50 rounded-xl hover:bg-brand-50 dark:hover:bg-brand-900/20 transition text-left group">
                                <i data-lucide="mail" class="w-4 h-4 text-gray-400 group-hover:text-brand-600"></i>
                                <span class="text-xs font-bold text-gray-600 dark:text-gray-300 group-hover:text-brand-600">Envoyer rapport par email</span>
                            </button>
                            <button onclick="currentView='rh'; renderView();" class="w-full flex items-center gap-3 p-3 bg-[#112240]/50 dark:bg-gray-800/50 rounded-xl hover:bg-brand-50 dark:hover:bg-brand-900/20 transition text-left group">
                                <i data-lucide="users" class="w-4 h-4 text-gray-400 group-hover:text-brand-600"></i>
                                <span class="text-xs font-bold text-gray-600 dark:text-gray-300 group-hover:text-brand-600">Gérer les comptes RH</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // ==========================================
    // RENDER: DOSSIER 360
    // ==========================================
    function renderDossier360() {
        const inst = db.institutions[db.ecoleActive];
        const classes = inst.pedagogie.classes;
        const isRetrouvailles = db.ecoleActive === 'Retrouvailles';

        // Build group UI: cascade for Retrouvailles, simple dropdown for Harmonie
        let groupOptionsHtml = '';
        if (isRetrouvailles) {
            const eb = classes.filter(c => c.includes('EB'));
            const hum = classes.filter(c => c.includes('Humanités'));
            const optionsTech = inst.pedagogie.optionsTech;
            const optionsNonTech = inst.pedagogie.optionsNonTech;

            // Step 1: all classes
            const allClassesOptions = [
                `<option value="" disabled selected>Choisir la classe...</option>`,
                `<optgroup label="🌐 Diffusion Générale">`,
                `<option value="tous">Tous les élèves — G.S. Retrouvailles</option>`,
                `</optgroup>`,
                `<optgroup label="📚 Enseignement de Base">`,
                ...eb.map(c => `<option value="${c}">${c}</option>`),
                `</optgroup>`,
                `<optgroup label="🎓 Humanités">`,
                ...hum.map(c => `<option value="${c}">${c}</option>`),
                `</optgroup>`
            ].join('');

            // Step 3 options per section
            const techOptions = optionsTech.map(o => `<option value="${o}">${o}</option>`).join('');
            const nonTechOptions = optionsNonTech.map(o => `<option value="${o}">${o}</option>`).join('');

            groupOptionsHtml = `
                <div class="space-y-3">

                    <!-- Étape 1: Classe -->
                    <div>
                        <label class="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">
                            Étape 1 — Classe
                        </label>
                        <select id="cascade-classe" class="w-full px-4 py-3 bg-[#112240]/80 dark:bg-[#112240] border border-gray-200 dark:border-white/10 rounded-lg text-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-brand-500 font-medium">
                            ${allClassesOptions}
                        </select>
                    </div>

                    <!-- Étape 2: Section (uniquement pour Humanités) -->
                    <div id="cascade-section-wrap" class="hidden transition-all">
                        <label class="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">
                            Étape 2 — Section
                        </label>
                        <div class="flex gap-2">
                            <button type="button" data-sec="Technique"
                                class="cascade-sec-btn flex-1 py-3 px-4 rounded-xl border-2 border-gray-200 dark:border-gray-700 text-sm font-black text-gray-500 dark:text-gray-400 hover:border-blue-400 hover:text-blue-600 transition-all text-center">
                                📘 Technique
                            </button>
                            <button type="button" data-sec="Non Technique"
                                class="cascade-sec-btn flex-1 py-3 px-4 rounded-xl border-2 border-gray-200 dark:border-gray-700 text-sm font-black text-gray-500 dark:text-gray-400 hover:border-green-400 hover:text-green-600 transition-all text-center">
                                📗 Non Technique
                            </button>
                        </div>
                        <input type="hidden" id="cascade-section-val" value="">
                    </div>

                    <!-- Étape 3: Option -->
                    <div id="cascade-option-wrap" class="hidden transition-all">
                        <label class="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">
                            Étape 3 — Option
                        </label>
                        <select id="cascade-option" class="w-full px-4 py-3 bg-[#112240]/80 dark:bg-[#112240] border border-gray-200 dark:border-white/10 rounded-lg text-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-brand-500 font-medium">
                            <option value="" disabled selected>Choisir une option...</option>
                            <optgroup id="cascade-option-tech" label="Options Techniques" style="display:none">${techOptions}</optgroup>
                            <optgroup id="cascade-option-nontech" label="Options Non Techniques" style="display:none">${nonTechOptions}</optgroup>
                        </select>
                    </div>

                    <!-- Résumé de la sélection -->
                    <div id="cascade-summary" class="hidden p-3 bg-brand-50 dark:bg-brand-900/20 border border-brand-200 dark:border-brand-800/50 rounded-xl text-xs font-bold text-brand-700 dark:text-brand-300">
                        🎯 Cible : <span id="cascade-summary-text"></span>
                    </div>
                </div>
            `;
        } else {
            // Harmonie: simple dropdown with Maternelle + Primaire
            const mat = classes.filter(c => c.includes('Maternelle'));
            const prim = classes.filter(c => c.includes('Primaire'));
            groupOptionsHtml = `
                <select class="w-full px-4 py-3 bg-[#112240]/80 dark:bg-[#112240] border border-gray-200 dark:border-white/10 rounded-lg text-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-brand-500 font-medium">
                    <option disabled selected>Sélectionnez la classe cible...</option>
                    <optgroup label="🌐 Diffusion Générale">
                        <option>Tous les élèves — C.S. Harmonie</option>
                        <option>Toutes les Maternelles</option>
                        <option>Toutes les Primaires</option>
                    </optgroup>
                    <optgroup label="Section Maternelle">
                        ${mat.map(c => `<option>${c}</option>`).join('')}
                    </optgroup>
                    <optgroup label="Section Primaire">
                        ${prim.map(c => `<option>${c}</option>`).join('')}
                    </optgroup>
                </select>
            `;
        }

        ui.content.innerHTML = `
            <div class="mb-8 flex justify-between items-end">
                <div>
                    <h2 class="text-3xl font-black dark:text-white uppercase tracking-tighter">Dossier 360° (Parents)</h2>
                    <p class="text-xs text-gray-500 font-bold mt-1 uppercase tracking-widest">Rechercher et visualiser la fiche de l'élève telle que vue par le parent</p>
                </div>
            </div>
            <div class="glass-panel p-10 rounded-[2.5rem] shadow-2xl border border-white/20">
                <h3 class="text-xl font-bold mb-6 dark:text-white">Recherche d'un dossier élève</h3>
                <div class="flex gap-4 max-w-2xl mb-8">
                    <input type="text" id="search-eleve-360" placeholder="Entrez le nom de l'élève (ex: MUKENDI KABUYA)" class="flex-1 px-4 py-3 bg-white/10 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500">
                    <button onclick="window.location.href='/parent-dashboard.html'" class="px-6 py-3 bg-brand-600 text-white font-bold rounded-lg hover:bg-brand-500 transition-all shadow-lg">Consulter le dossier</button>
                </div>
                
                <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div class="p-6 bg-blue-50 dark:bg-blue-900/20 rounded-2xl border border-blue-100 dark:border-blue-800/50">
                        <i data-lucide="line-chart" class="w-8 h-8 text-blue-500 mb-4"></i>
                        <h4 class="font-bold mb-2 dark:text-white">Suivi Académique</h4>
                        <p class="text-xs text-gray-500 dark:text-gray-400">Consultez les moyennes, l'évolution et les bulletins de l'élève.</p>
                    </div>
                    <div class="p-6 bg-amber-50 dark:bg-amber-900/20 rounded-2xl border border-amber-100 dark:border-amber-800/50">
                        <i data-lucide="wallet" class="w-8 h-8 text-amber-500 mb-4"></i>
                        <h4 class="font-bold mb-2 dark:text-white">Situation Financière</h4>
                        <p class="text-xs text-gray-500 dark:text-gray-400">Vérifiez les paiements, minervals et l'état des frais divers.</p>
                    </div>
                    <div class="p-6 bg-green-50 dark:bg-green-900/20 rounded-2xl border border-green-100 dark:border-green-800/50">
                        <i data-lucide="user-check" class="w-8 h-8 text-green-500 mb-4"></i>
                        <h4 class="font-bold mb-2 dark:text-white">Assiduité & Conduite</h4>
                        <p class="text-xs text-gray-500 dark:text-gray-400">Passez en revue les présences, absences et notes de conduite.</p>
                    </div>
                </div>

                <!-- NOUVEAU: Espace d'envoi aux parents -->
                <div class="mt-12 pt-10 border-t border-white/10">
                    <h3 class="text-xl font-bold mb-2 dark:text-white flex items-center gap-2">
                        <i data-lucide="send" class="w-6 h-6 text-brand-500"></i> Partager des informations avec les parents
                    </h3>
                    <p class="text-sm text-gray-500 mb-8">Mettez à jour le portail des parents en leur envoyant de nouvelles données (devoirs, alertes de conduite, rappels financiers).</p>
                    
                    <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        <!-- Formulaire d'envoi -->
                        <div class="bg-[#112240]/50 dark:bg-gray-800/50 p-6 rounded-2xl border border-gray-200 dark:border-gray-700">
                            <form id="form-send-parent" class="space-y-4">
                                <div>
                                    <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Type d'information</label>
                                    <select class="w-full px-4 py-3 bg-[#112240]/80 dark:bg-[#112240] border border-gray-200 dark:border-white/10 rounded-lg text-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-brand-500">
                                        <option>Nouveau Devoir / Cahier de texte</option>
                                        <option>Note d'Évaluation</option>
                                        <option>Alerte Assiduité / Conduite</option>
                                        <option>Rappel Financier</option>
                                        <option>Message Général</option>
                                    </select>
                                </div>
                                <div>
                                    <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Cible de la communication</label>
                                    
                                    <!-- Premium Toggle -->
                                    <div class="flex bg-white/10 dark:bg-gray-900/50 p-1.5 rounded-2xl mb-4 w-fit shadow-inner border border-gray-200 dark:border-gray-700">
                                        <button type="button" id="btn-target-indiv" class="px-6 py-2.5 text-sm font-black rounded-xl transition-all bg-[#112240]/80 dark:bg-gray-800 shadow-md text-brand-600 scale-105">Individuel (Élève)</button>
                                        <button type="button" id="btn-target-group" class="px-6 py-2.5 text-sm font-black rounded-xl transition-all text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">Groupe (Classe)</button>
                                    </div>
                                    
                                    <!-- Input for Individual -->
                                    <div id="target-individual" class="animate-fade-in">
                                        <input type="text" placeholder="Rechercher l'élève (Ex: MUKENDI KABUYA)" class="w-full px-4 py-3 bg-[#112240]/80 dark:bg-[#112240] border border-gray-200 dark:border-white/10 rounded-lg text-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-brand-500">
                                    </div>
                                    
                                    <!-- Select for Group -->
                                    <div id="target-group" class="hidden animate-fade-in">
                                        ${groupOptionsHtml}
                                    </div>
                                </div>
                                <div>
                                    <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Détails / Contenu</label>
                                    <textarea rows="3" placeholder="Saisissez le contenu à envoyer..." class="w-full px-4 py-3 bg-[#112240]/80 dark:bg-[#112240] border border-gray-200 dark:border-white/10 rounded-lg text-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-brand-500"></textarea>
                                </div>

                                <!-- Zone d'upload pièce jointe -->
                                <div>
                                    <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Pièce Jointe <span class="text-gray-400 font-normal normal-case">(optionnel)</span></label>
                                    
                                    <div id="upload-zone"
                                        class="relative border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-2xl p-6 text-center cursor-pointer hover:border-brand-400 hover:bg-brand-50/30 dark:hover:bg-brand-900/10 transition-all group"
                                        onclick="document.getElementById('file-input-parent').click()">
                                        
                                        <input type="file" id="file-input-parent" class="hidden" accept="image/*,.pdf,.doc,.docx">
                                        
                                        <!-- Icône centrale -->
                                        <div class="flex flex-col items-center gap-3">
                                            <div class="w-14 h-14 rounded-2xl bg-white/10 dark:bg-gray-700 flex items-center justify-center group-hover:bg-brand-100 dark:group-hover:bg-brand-900/30 transition-all">
                                                <i data-lucide="upload-cloud" class="w-7 h-7 text-gray-400 group-hover:text-brand-500 transition-colors"></i>
                                            </div>
                                            <div>
                                                <p class="text-sm font-bold text-gray-600 dark:text-gray-300">Glissez votre fichier ici</p>
                                                <p class="text-xs text-gray-400 mt-1">ou <span class="text-brand-500 font-bold underline-offset-2 underline">cliquez pour parcourir</span></p>
                                            </div>
                                            <div class="flex gap-2 flex-wrap justify-center mt-1">
                                                <span class="px-2.5 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-600 text-[10px] font-black rounded-full uppercase tracking-wider">📷 Image</span>
                                                <span class="px-2.5 py-1 bg-red-100 dark:bg-red-900/30 text-red-600 text-[10px] font-black rounded-full uppercase tracking-wider">📄 PDF</span>
                                                <span class="px-2.5 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 text-[10px] font-black rounded-full uppercase tracking-wider">📝 Word</span>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Prévisualisation du fichier sélectionné -->
                                    <div id="file-preview" class="hidden mt-3 p-3 bg-[#112240]/80 dark:bg-[#112240] border border-gray-200 dark:border-white/10 rounded-xl flex items-center gap-3">
                                        <div id="file-preview-icon" class="w-10 h-10 rounded-xl bg-brand-100 flex items-center justify-center flex-shrink-0">
                                            <i data-lucide="file" class="w-5 h-5 text-brand-600"></i>
                                        </div>
                                        <div class="flex-1 min-w-0">
                                            <p id="file-preview-name" class="text-sm font-bold text-gray-800 dark:text-white truncate"></p>
                                            <p id="file-preview-size" class="text-xs text-gray-400 mt-0.5"></p>
                                        </div>
                                        <button type="button" id="file-remove-btn" class="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all flex-shrink-0">
                                            <i data-lucide="x" class="w-4 h-4"></i>
                                        </button>
                                    </div>
                                </div>

                                <button type="button" onclick="alert('Informations envoyées avec succès sur le portail du parent !')" class="w-full py-3 bg-brand-600 text-white font-bold rounded-lg hover:bg-brand-500 transition-all flex items-center justify-center gap-2 shadow-lg mt-4">
                                    <i data-lucide="upload-cloud" class="w-5 h-5"></i> Publier sur l'Espace Parent
                                </button>
                            </form>
                        </div>
                        
                        <!-- Historique d'envoi -->
                        <div class="bg-[#112240]/50 dark:bg-gray-800/50 p-6 rounded-2xl border border-gray-200 dark:border-gray-700">
                            <h4 class="font-bold text-gray-700 dark:text-white mb-6 uppercase tracking-wider text-sm border-b dark:border-gray-700 pb-2">Derniers envois</h4>
                            <div class="space-y-4">
                                <div class="p-4 bg-[#112240]/80 dark:bg-[#112240] rounded-xl border border-gray-100 dark:border-white/5 flex items-start gap-4 hover:shadow-md transition-shadow">
                                    <div class="p-2 bg-amber-100 text-amber-600 rounded-lg"><i data-lucide="book-open" class="w-4 h-4"></i></div>
                                    <div>
                                        <p class="text-sm font-bold dark:text-white">Devoir de Mathématiques</p>
                                        <p class="text-xs text-gray-500">Envoyé à: 3ème Humanité (Scientifique)</p>
                                        <p class="text-[10px] text-gray-400 mt-1 font-mono">Il y a 2 heures</p>
                                    </div>
                                </div>
                                <div class="p-4 bg-[#112240]/80 dark:bg-[#112240] rounded-xl border border-gray-100 dark:border-white/5 flex items-start gap-4 hover:shadow-md transition-shadow">
                                    <div class="p-2 bg-red-100 text-red-600 rounded-lg"><i data-lucide="alert-triangle" class="w-4 h-4"></i></div>
                                    <div>
                                        <p class="text-sm font-bold dark:text-white">Alerte Retard</p>
                                        <p class="text-xs text-gray-500">Envoyé à: Parent de MUKENDI KABUYA</p>
                                        <p class="text-[10px] text-gray-400 mt-1 font-mono">Aujourd'hui, 08:45</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Logic for toggling target type + cascade for Retrouvailles
        setTimeout(() => {
            const btnIndiv = document.getElementById('btn-target-indiv');
            const btnGroup = document.getElementById('btn-target-group');
            const targetIndiv = document.getElementById('target-individual');
            const targetGroup = document.getElementById('target-group');

            if (btnIndiv && btnGroup) {
                btnIndiv.onclick = () => {
                    targetIndiv.classList.remove('hidden');
                    targetGroup.classList.add('hidden');
                    btnIndiv.className = "px-6 py-2.5 text-sm font-black rounded-xl transition-all bg-[#112240]/80 dark:bg-gray-800 shadow-md text-brand-600 scale-105";
                    btnGroup.className = "px-6 py-2.5 text-sm font-black rounded-xl transition-all text-gray-500 hover:text-gray-700 dark:hover:text-gray-300";
                };
                btnGroup.onclick = () => {
                    targetGroup.classList.remove('hidden');
                    targetIndiv.classList.add('hidden');
                    btnGroup.className = "px-6 py-2.5 text-sm font-black rounded-xl transition-all bg-[#112240]/80 dark:bg-gray-800 shadow-md text-brand-600 scale-105";
                    btnIndiv.className = "px-6 py-2.5 text-sm font-black rounded-xl transition-all text-gray-500 hover:text-gray-700 dark:hover:text-gray-300";
                };
            }

            // Cascade logic for Retrouvailles
            const cascadeClasse = document.getElementById('cascade-classe');
            const sectionWrap = document.getElementById('cascade-section-wrap');
            const optionWrap = document.getElementById('cascade-option-wrap');
            const sectionVal = document.getElementById('cascade-section-val');
            const cascadeOption = document.getElementById('cascade-option');
            const summary = document.getElementById('cascade-summary');
            const summaryText = document.getElementById('cascade-summary-text');
            const secBtns = document.querySelectorAll('.cascade-sec-btn');
            const optionTechGroup = document.getElementById('cascade-option-tech');
            const optionNonTechGroup = document.getElementById('cascade-option-nontech');

            function updateSummary() {
                const cls = cascadeClasse ? cascadeClasse.value : '';
                const sec = sectionVal ? sectionVal.value : '';
                const opt = cascadeOption ? cascadeOption.value : '';
                if (!cls) return;
                let txt = cls;
                if (sec) txt += ` — ${sec}`;
                if (opt) txt += ` — ${opt}`;
                if (summaryText) summaryText.textContent = txt;
                if (summary) summary.classList.remove('hidden');
            }

            if (cascadeClasse) {
                cascadeClasse.onchange = () => {
                    const val = cascadeClasse.value;
                    const isHum = val.includes('Humanités');
                    // Reset downstream
                    if (sectionWrap) sectionWrap.classList.toggle('hidden', !isHum);
                    if (optionWrap) optionWrap.classList.add('hidden');
                    if (sectionVal) sectionVal.value = '';
                    if (cascadeOption) cascadeOption.value = '';
                    if (summary) summary.classList.add('hidden');
                    secBtns.forEach(b => {
                        b.className = "cascade-sec-btn flex-1 py-3 px-4 rounded-xl border-2 border-gray-200 dark:border-gray-700 text-sm font-black text-gray-500 dark:text-gray-400 hover:border-blue-400 hover:text-blue-600 transition-all text-center";
                    });
                    if (!isHum && val && val !== 'tous') updateSummary();
                };
            }

            secBtns.forEach(btn => {
                btn.onclick = () => {
                    const sec = btn.dataset.sec;
                    if (sectionVal) sectionVal.value = sec;
                    // Highlight active button
                    secBtns.forEach(b => {
                        b.className = "cascade-sec-btn flex-1 py-3 px-4 rounded-xl border-2 border-gray-200 dark:border-gray-700 text-sm font-black text-gray-500 dark:text-gray-400 hover:border-blue-400 hover:text-blue-600 transition-all text-center";
                    });
                    btn.className = sec === 'Technique'
                        ? "cascade-sec-btn flex-1 py-3 px-4 rounded-xl border-2 border-blue-500 bg-blue-50 dark:bg-blue-900/30 text-sm font-black text-blue-600 transition-all text-center"
                        : "cascade-sec-btn flex-1 py-3 px-4 rounded-xl border-2 border-green-500 bg-green-50 dark:bg-green-900/30 text-sm font-black text-green-600 transition-all text-center";
                    // Show options
                    if (optionWrap) optionWrap.classList.remove('hidden');
                    if (optionTechGroup) optionTechGroup.style.display = sec === 'Technique' ? '' : 'none';
                    if (optionNonTechGroup) optionNonTechGroup.style.display = sec === 'Non Technique' ? '' : 'none';
                    if (cascadeOption) cascadeOption.value = '';
                    if (summary) summary.classList.add('hidden');
                };
            });

            if (cascadeOption) {
                cascadeOption.onchange = () => updateSummary();
            }

            // File upload logic
            const fileInput = document.getElementById('file-input-parent');
            const uploadZone = document.getElementById('upload-zone');
            const filePreview = document.getElementById('file-preview');
            const filePreviewName = document.getElementById('file-preview-name');
            const filePreviewSize = document.getElementById('file-preview-size');
            const filePreviewIcon = document.getElementById('file-preview-icon');
            const fileRemoveBtn = document.getElementById('file-remove-btn');

            function formatFileSize(bytes) {
                if (bytes < 1024) return bytes + ' B';
                if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' Ko';
                return (bytes / (1024 * 1024)).toFixed(1) + ' Mo';
            }

            function getFileIcon(name) {
                const ext = name.split('.').pop().toLowerCase();
                if (['jpg','jpeg','png','gif','webp','bmp'].includes(ext)) return { icon: 'image', color: 'bg-blue-100 text-blue-600' };
                if (ext === 'pdf') return { icon: 'file-text', color: 'bg-red-100 text-red-600' };
                if (['doc','docx'].includes(ext)) return { icon: 'file-text', color: 'bg-blue-100 text-blue-700' };
                return { icon: 'file', color: 'bg-white/10 text-gray-600' };
            }

            function showPreview(file) {
                const { icon, color } = getFileIcon(file.name);
                if (filePreviewName) filePreviewName.textContent = file.name;
                if (filePreviewSize) filePreviewSize.textContent = formatFileSize(file.size);
                if (filePreviewIcon) {
                    filePreviewIcon.className = `w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`;
                    filePreviewIcon.innerHTML = `<i data-lucide="${icon}" class="w-5 h-5"></i>`;
                }
                if (filePreview) filePreview.classList.remove('hidden');
                if (uploadZone) uploadZone.classList.add('border-brand-400', 'bg-brand-50/30');
                if (window.lucide) lucide.createIcons();
            }

            function clearFile() {
                if (fileInput) fileInput.value = '';
                if (filePreview) filePreview.classList.add('hidden');
                if (uploadZone) uploadZone.classList.remove('border-brand-400', 'bg-brand-50/30');
            }

            if (fileInput) {
                fileInput.onchange = (e) => {
                    const file = e.target.files[0];
                    if (file) showPreview(file);
                };
            }

            if (fileRemoveBtn) {
                fileRemoveBtn.onclick = (e) => { e.stopPropagation(); clearFile(); };
            }

            // Drag & drop support
            if (uploadZone) {
                uploadZone.ondragover = (e) => {
                    e.preventDefault();
                    uploadZone.classList.add('border-brand-500', 'bg-brand-50/50', 'scale-[1.01]');
                };
                uploadZone.ondragleave = () => {
                    uploadZone.classList.remove('border-brand-500', 'bg-brand-50/50', 'scale-[1.01]');
                };
                uploadZone.ondrop = (e) => {
                    e.preventDefault();
                    uploadZone.classList.remove('border-brand-500', 'bg-brand-50/50', 'scale-[1.01]');
                    const file = e.dataTransfer.files[0];
                    if (file) { if (fileInput) fileInput.files = e.dataTransfer.files; showPreview(file); }
                };
            }
        }, 100);
    }

    // ==========================================
    // VUE: GESTION DES COMPTES
    // ==========================================
    // ==========================================
    // VUE: GESTION DES COMPTES (SUPER-ADMIN SUPRÊME)
    // ==========================================
    function renderGestionComptes(fromSync = false) {
        if (!fromSync) {
            // Synchroniser en arrière-plan depuis Neon DB pour récupérer les nouveaux inscrits (ex: DP sur téléphone)
            syncRemoteUsersWithLocal(true).then(() => {
                if (currentView === 'gestion-comptes') {
                    renderGestionComptes(true);
                }
            }).catch(() => {});
        }

        let usersList = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
        
        // Assurer la présence permanente du Super-Admin s'il n'existe pas encore
        if (!usersList.some(u => u.email && (u.email.toLowerCase() === 'chadrackisoloke@gmail.com' || u.email.toLowerCase() === 'admin@retrouvailes.cd'))) {
            usersList.unshift({
                id: 99,
                email: 'chadrackisoloke@gmail.com',
                password: 'chada123',
                role: 'Super-Admin',
                nom: 'EKOTO ISOLOKE',
                prenom: 'CHADA',
                ecole: 'Harmonie-Retrouvailles',
                phone: '+243827613009',
                faceDescriptor: null
            });
            localStorage.setItem('hr_users_db_v2', JSON.stringify(usersList));
        }

        // Filtres actuels — synchronisés strictement avec l'établissement actif pour éviter toute fuite
        window._userFilterRole = window._userFilterRole || 'Tous';
        window._userFilterEcole = window._userFilterEcole || (db?.ecoleActive || 'Harmonie');
        window._userSearchQuery = window._userSearchQuery || '';

        // Appliquer les filtres de façon stricte
        const targetEcole = window._userFilterEcole || db.ecoleActive || 'Harmonie';
        let filteredUsers = usersList.filter(u => {
            const matchRole = window._userFilterRole === 'Tous' || u.role === window._userFilterRole;
            const matchEcole = targetEcole === 'Tous' 
                ? true 
                : (u.ecole === targetEcole || (u.ecole && u.ecole.toLowerCase() === targetEcole.toLowerCase()) || (u.role === 'Super-Admin' || u.role === 'Direction Générale'));
            const query = window._userSearchQuery.toLowerCase();
            const matchQuery = !query || 
                (u.nom && u.nom.toLowerCase().includes(query)) ||
                (u.prenom && u.prenom.toLowerCase().includes(query)) ||
                (u.email && u.email.toLowerCase().includes(query)) ||
                (u.role && u.role.toLowerCase().includes(query));
            return matchRole && matchEcole && matchQuery;
        });

        // Métriques pour l'école sélectionnée
        const totalUsers = filteredUsers.length;
        const totalEnseignants = filteredUsers.filter(u => u.role === 'Enseignant' || u.role === 'Professeur' || u.role === 'Instituteur').length;
        const totalBioEnrolled = filteredUsers.filter(u => u.faceDescriptor && Array.isArray(u.faceDescriptor) && u.faceDescriptor.length === 128).length;
        const totalDirection = filteredUsers.filter(u => ['Super-Admin', 'Direction Générale', 'Direction', 'Préfet', 'Directeur (D.P)', 'D.P', 'D.E', 'D.D'].includes(u.role)).length;

        // Action: Modal d'édition d'utilisateur
        window.openEditUserModal = function(id) {
            const allUsers = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
            const u = allUsers.find(x => x.id == id);
            if (!u) return;

            const modalHtml = `
                <div id="user-edit-modal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md fade-in">
                    <div class="glass-panel border border-white/15 bg-[#0a192f]/95 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative text-white">
                        <div class="flex items-center justify-between pb-4 mb-4 border-b border-white/10">
                            <div class="flex items-center gap-3">
                                <div class="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-400 font-bold">
                                    <i data-lucide="user-cog" class="w-5 h-5"></i>
                                </div>
                                <div>
                                    <h3 class="font-black text-lg text-white">Modifier le Compte</h3>
                                    <p class="text-xs text-gray-400 font-mono">${u.email}</p>
                                </div>
                            </div>
                            <button onclick="document.getElementById('user-edit-modal').remove()" class="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition">
                                <i data-lucide="x" class="w-5 h-5"></i>
                            </button>
                        </div>

                        <form id="form-edit-user" onsubmit="event.preventDefault(); window.saveEditedUser(${u.id});" class="space-y-4 text-left">
                            <div class="grid grid-cols-2 gap-3">
                                <div>
                                    <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Prénom</label>
                                    <input type="text" id="edit-prenom" value="${u.prenom || ''}" class="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none" required />
                                </div>
                                <div>
                                    <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Nom</label>
                                    <input type="text" id="edit-nom" value="${u.nom || ''}" class="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none" required />
                                </div>
                            </div>

                            <div>
                                <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Email / Identifiant</label>
                                <input type="email" id="edit-email" value="${u.email || ''}" class="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none" required />
                            </div>

                            <div class="grid grid-cols-2 gap-3">
                                <div>
                                    <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Rôle</label>
                                    <select id="edit-role" class="w-full bg-[#0d1e36] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none">
                                        <option value="Super-Admin" ${u.role === 'Super-Admin' ? 'selected' : ''}>Super-Admin</option>
                                        <option value="Direction Générale" ${u.role === 'Direction Générale' ? 'selected' : ''}>Direction Générale</option>
                                        <option value="Directeur (D.P)" ${u.role === 'Directeur (D.P)' ? 'selected' : ''}>Directeur (D.P) - Harmonie</option>
                                        <option value="Préfet" ${u.role === 'Préfet' ? 'selected' : ''}>Préfet - Retrouvailles</option>
                                        <option value="Enseignant" ${u.role === 'Enseignant' ? 'selected' : ''}>Enseignant / Professeur</option>
                                        <option value="Comptable" ${u.role === 'Comptable' ? 'selected' : ''}>Comptable</option>
                                        <option value="Réceptionniste" ${u.role === 'Réceptionniste' ? 'selected' : ''}>🛎️ Réceptionniste</option>
                                        <option value="Technicien de l'école" ${u.role === "Technicien de l'école" ? 'selected' : ''}>🔧 Technicien de l'école</option>
                                        <option value="Nettoyeuse" ${u.role === 'Nettoyeuse' ? 'selected' : ''}>🧹 Nettoyeuse</option>
                                        <option value="Parent" ${u.role === 'Parent' ? 'selected' : ''}>Parent</option>
                                    </select>
                                </div>
                                <div>
                                    <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Institution</label>
                                    <select id="edit-ecole" class="w-full bg-[#0d1e36] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none">
                                        <option value="Harmonie" ${u.ecole === 'Harmonie' ? 'selected' : ''}>C.S. Harmonie</option>
                                        <option value="Retrouvailles" ${u.ecole === 'Retrouvailles' ? 'selected' : ''}>G.S. Retrouvailles</option>
                                        <option value="Harmonie-Retrouvailles" ${u.ecole === 'Harmonie-Retrouvailles' ? 'selected' : ''}>Toutes (Direction)</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Mot de passe</label>
                                <div class="relative">
                                    <input type="text" id="edit-password" value="${u.password || ''}" class="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white font-mono focus:border-amber-400 focus:outline-none" required />
                                </div>
                            </div>

                            <div class="pt-4 flex items-center justify-end gap-3 border-t border-white/10">
                                <button type="button" onclick="document.getElementById('user-edit-modal').remove()" class="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-bold transition">
                                    Annuler
                                </button>
                                <button type="submit" class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-500/20 transition">
                                    Enregistrer les Modifications
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', modalHtml);
            if (window.lucide) lucide.createIcons();
        };

        async function syncSingleUserToServer(userObj) {
            try {
                const payload = { ...userObj, telephone: userObj.phone || userObj.telephone || '', statut: userObj.statut || 'Actif' };
                if (!payload.password || payload.password === '••••••') {
                    delete payload.password;
                    delete payload.mot_de_passe;
                }
                const resp = await fetch('/api/utilisateurs', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const data = await resp.json().catch(() => ({}));
                if (resp.status === 401 || resp.status === 403) {
                    showNotification('Session Super-Admin expirée : reconnectez-vous sur /admin-login.html pour synchroniser ce compte.', 'error');
                    return { ok: false, message: data.message };
                }
                if (!resp.ok) {
                    showNotification(data.message || 'Erreur lors de l\'enregistrement serveur.', 'error');
                    return { ok: false, message: data.message };
                }
                if (data.user && data.user.id) {
                    let dbList = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
                    const idx = dbList.findIndex(x => (x.email || '').toLowerCase() === (data.user.email || '').toLowerCase());
                    if (idx >= 0) {
                        dbList[idx].id = data.user.id;
                        dbList[idx].statut = data.user.statut || 'Actif';
                        localStorage.setItem('hr_users_db_v2', JSON.stringify(dbList));
                    }
                }
                return { ok: true, user: data.user };
            } catch (e) {
                showNotification('Serveur injoignable : vérifiez votre connexion Internet.', 'error');
                return { ok: false };
            }
        }

        window.syncUserToServer = async function(id) {
            const allUsers = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
            const u = allUsers.find(x => x.id == id);
            if (!u) return;
            const res = await syncSingleUserToServer(u);
            if (res.ok) {
                showNotification(`Compte ${u.prenom} ${u.nom} synchronisé sur le serveur (prêt pour la connexion).`, 'success');
                renderGestionComptes(true);
            }
        };

        // Action: Sauvegarder les modifications
        window.saveEditedUser = async function(id) {
            let allUsers = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
            const u = allUsers.find(x => x.id == id);
            if (!u) return;
            u.prenom = document.getElementById('edit-prenom').value.trim();
            u.nom = document.getElementById('edit-nom').value.trim();
            u.email = document.getElementById('edit-email').value.trim();
            u.role = document.getElementById('edit-role').value;
            u.ecole = document.getElementById('edit-ecole').value;
            const editedPwd = document.getElementById('edit-password').value.trim();
            if (editedPwd && editedPwd !== '••••••') {
                u.password = editedPwd;
                u.mot_de_passe = editedPwd;
            }
            u.statut = 'Actif';

            localStorage.setItem('hr_users_db_v2', JSON.stringify(allUsers));
            document.getElementById('user-edit-modal')?.remove();

            const syncRes = await syncSingleUserToServer(u);
            if (syncRes.ok) {
                showNotification('Compte mis à jour et synchronisé sur le serveur.', 'success');
            }
            renderGestionComptes(true);
        };

        // Action: Réinitialiser l'empreinte faciale
        window.resetUserBiometrics = function(id) {
            let allUsers = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
            const u = allUsers.find(x => x.id == id);
            if (!u) return;
            if (confirm(`Voulez-vous réinitialiser l'empreinte faciale de ${u.prenom} ${u.nom} ? L'utilisateur devra ré-enregistrer son visage lors de sa prochaine connexion.`)) {
                u.faceDescriptor = null;
                u.biometric = false;
                localStorage.setItem('hr_users_db_v2', JSON.stringify(allUsers));
                showNotification(`Empreinte réinitialisée pour ${u.prenom} ${u.nom}.`, 'info');
                renderGestionComptes(true);
            }
        };

        // Action: Supprimer un compte
        window.deleteUserAccount = function(id) {
            let allUsers = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
            const u = allUsers.find(x => x.id == id);
            if (!u) return;
            if (u.email.toLowerCase() === 'chadrackisoloke@gmail.com' || u.email.toLowerCase() === 'admin@retrouvailes.cd') {
                alert("⛔ Action interdite : Vous ne pouvez pas supprimer le compte Super-Administrateur principal.");
                return;
            }
            if (confirm(`⚠️ Confirmation de suppression : Êtes-vous sûr de vouloir supprimer définitivement le compte de ${u.prenom} ${u.nom} (${u.email}) ?`)) {
                allUsers = allUsers.filter(x => x.id != id);
                localStorage.setItem('hr_users_db_v2', JSON.stringify(allUsers));

                // Supprimer sur Neon DB
                try {
                    fetch(`/api/utilisateurs?email=${encodeURIComponent(u.email)}`, { method: 'DELETE' }).catch(() => {});
                } catch (e) {}

                showNotification(`Compte de ${u.prenom} ${u.nom} supprimé avec succès.`, 'success');
                renderGestionComptes(true);
            }
        };

        // Action: Nettoyer tous les comptes fictifs / tests
        window.cleanupDummyAccounts = function() {
            if (confirm("🧹 NETTOYAGE COMPLET : Voulez-vous supprimer tous les comptes de test/fictifs pour laisser uniquement le Super-Admin et préparer le système aux vraies données des enseignants ?")) {
                let allUsers = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
                const superAdmin = allUsers.find(u => u.email.toLowerCase() === 'chadrackisoloke@gmail.com' || u.role === 'Super-Admin') || {
                    id: 99,
                    email: 'chadrackisoloke@gmail.com',
                    password: 'chada123',
                    role: 'Super-Admin',
                    nom: 'EKOTO ISOLOKE',
                    prenom: 'CHADA',
                    ecole: 'Harmonie-Retrouvailles',
                    phone: '+243827613009'
                };
                
                // Conserver uniquement le Super-Admin
                allUsers = [superAdmin];
                localStorage.setItem('hr_users_db_v2', JSON.stringify(allUsers));
                localStorage.setItem('hr_cloud_accounts', JSON.stringify(allUsers));
                showNotification("Base nettoyée avec succès ! Seul votre compte Super-Admin a été conservé.", "success");
                renderGestionComptes();
            }
        };

        // Gestion photo et webcam
        let _currentPhotoBase64 = null;
        let _webcamMediaStream = null;

        window.handlePhotoUpload = function(event) {
            const file = event.target.files && event.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = function(e) {
                _currentPhotoBase64 = e.target.result;
                const img = document.getElementById('photo-img');
                const ph = document.getElementById('photo-placeholder');
                const btnRem = document.getElementById('btn-remove-photo');
                if (img) { img.src = _currentPhotoBase64; img.classList.remove('hidden'); }
                if (ph) ph.classList.add('hidden');
                if (btnRem) btnRem.classList.remove('hidden');
            };
            reader.readAsDataURL(file);
        };

        window.startWebcamCapture = async function() {
            const container = document.getElementById('webcam-container');
            const video = document.getElementById('webcam-video');
            if (!container || !video) return;
            try {
                _webcamMediaStream = await navigator.mediaDevices.getUserMedia({ video: { width: 400, height: 400, facingMode: 'user' } });
                video.srcObject = _webcamMediaStream;
                container.classList.remove('hidden');
                if (window.lucide) lucide.createIcons();
            } catch(err) {
                alert("Impossible d'accéder à la webcam : " + (err.message || 'Vérifiez les permissions de votre navigateur.'));
            }
        };

        window.captureWebcamPhoto = function() {
            const video = document.getElementById('webcam-video');
            const canvas = document.getElementById('webcam-canvas');
            if (!video || !canvas) return;
            canvas.width = video.videoWidth || 320;
            canvas.height = video.videoHeight || 320;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            _currentPhotoBase64 = canvas.toDataURL('image/jpeg', 0.85);
            
            const img = document.getElementById('photo-img');
            const ph = document.getElementById('photo-placeholder');
            const btnRem = document.getElementById('btn-remove-photo');
            if (img) { img.src = _currentPhotoBase64; img.classList.remove('hidden'); }
            if (ph) ph.classList.add('hidden');
            if (btnRem) btnRem.classList.remove('hidden');
            
            window.stopWebcamCapture();
        };

        window.stopWebcamCapture = function() {
            if (_webcamMediaStream) {
                _webcamMediaStream.getTracks().forEach(t => t.stop());
                _webcamMediaStream = null;
            }
            const container = document.getElementById('webcam-container');
            if (container) container.classList.add('hidden');
        };

        window.removeSelectedPhoto = function() {
            _currentPhotoBase64 = null;
            const img = document.getElementById('photo-img');
            const ph = document.getElementById('photo-placeholder');
            const btnRem = document.getElementById('btn-remove-photo');
            const input = document.getElementById('photo-file-input');
            if (img) { img.src = ''; img.classList.add('hidden'); }
            if (ph) ph.classList.remove('hidden');
            if (btnRem) btnRem.classList.add('hidden');
            if (input) input.value = '';
        };

        window.onRoleChangeCreateUser = function() {
            const role = document.getElementById('new-role')?.value;
            const isSpecial = ['Réceptionniste', 'Technicien de l\'école', 'Nettoyeuse'].includes(role);
            const specialFields = document.getElementById('special-support-fields');
            const pwdConfirmWrapper = document.getElementById('new-password-confirm-wrapper');
            const emailWrapper = document.getElementById('new-email-wrapper');
            const emailInput = document.getElementById('new-email');

            if (specialFields) {
                specialFields.classList.toggle('hidden', !isSpecial);
            }
            if (pwdConfirmWrapper) {
                pwdConfirmWrapper.classList.toggle('hidden', !isSpecial);
            }
            if (emailWrapper && emailInput) {
                if (isSpecial) {
                    emailWrapper.querySelector('label').textContent = "Email (Optionnel)";
                    emailInput.required = false;
                } else {
                    emailWrapper.querySelector('label').textContent = "Email *";
                    emailInput.required = true;
                }
            }
        };

        // Action: Modal création nouvel utilisateur manuel
        window.openCreateUserModal = function() {
            _currentPhotoBase64 = null;
            const modalHtml = `
                <div id="user-create-modal" class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md fade-in overflow-y-auto">
                    <div class="glass-panel border border-white/15 bg-[#0a192f]/98 rounded-3xl max-w-lg w-full p-6 shadow-2xl relative text-white my-auto max-h-[92vh] overflow-y-auto">
                        <div class="flex items-center justify-between pb-4 mb-4 border-b border-white/10">
                            <div class="flex items-center gap-3">
                                <div class="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold">
                                    <i data-lucide="user-plus" class="w-5 h-5"></i>
                                </div>
                                <div>
                                    <h3 class="font-black text-lg text-white">Créer un Nouveau Compte</h3>
                                    <p class="text-xs text-gray-400">Personnel enseignant, administratif ou de soutien</p>
                                </div>
                            </div>
                            <button onclick="window.stopWebcamCapture(); document.getElementById('user-create-modal').remove()" class="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition">
                                <i data-lucide="x" class="w-5 h-5"></i>
                            </button>
                        </div>

                        <form id="form-create-user" onsubmit="event.preventDefault(); window.saveCreatedUser();" class="space-y-4 text-left">
                            <div class="grid grid-cols-2 gap-3">
                                <div>
                                    <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Rôle / Fonction *</label>
                                    <select id="new-role" onchange="window.onRoleChangeCreateUser()" class="w-full bg-[#0d1e36] border border-emerald-500/40 rounded-xl px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none">
                                        <option value="Enseignant" selected>Enseignant / Professeur</option>
                                        <option value="Direction Générale">Direction Générale</option>
                                        <option value="Directeur (D.P)">Directeur (D.P) - Primaire</option>
                                        <option value="Préfet">Préfet - Humanités</option>
                                        <option value="Comptable">Comptable</option>
                                        <option value="Réceptionniste">🛎️ Réceptionniste</option>
                                        <option value="Technicien de l'école">🔧 Technicien de l'école</option>
                                        <option value="Nettoyeuse">🧹 Nettoyeuse</option>
                                        <option value="Parent">Parent</option>
                                    </select>
                                </div>
                                <div>
                                    <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Établissement *</label>
                                    <select id="new-ecole" class="w-full bg-[#0d1e36] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none">
                                        <option value="Harmonie" ${db.ecoleActive === 'Harmonie' ? 'selected' : ''}>C.S. Harmonie (Primaire)</option>
                                        <option value="Retrouvailles" ${db.ecoleActive === 'Retrouvailles' ? 'selected' : ''}>G.S. Retrouvailles (Secondaire)</option>
                                        <option value="Harmonie-Retrouvailles">Harmonie & Retrouvailles (Toutes)</option>
                                    </select>
                                </div>
                            </div>

                            <div class="grid grid-cols-2 gap-3">
                                <div>
                                    <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Prénom *</label>
                                    <input type="text" id="new-prenom" placeholder="Ex: Paul" class="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none" required />
                                </div>
                                <div>
                                    <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Nom *</label>
                                    <input type="text" id="new-nom" placeholder="Ex: KASONGO" class="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none" required />
                                </div>
                            </div>

                            <!-- Champs Spécifiques Réceptionniste, Technicien, Nettoyeuse (Activés par défaut si sélectionné) -->
                            <div id="special-support-fields" class="hidden p-3.5 bg-white/5 border border-cyan-500/30 rounded-2xl space-y-3">
                                <div class="flex items-center gap-2 text-cyan-300 text-xs font-bold uppercase tracking-wider">
                                    <i data-lucide="badge-info" class="w-4 h-4"></i> Informations Profil Personnel
                                </div>
                                <div class="grid grid-cols-2 gap-3">
                                    <div>
                                        <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Sexe</label>
                                        <select id="new-sexe" class="w-full bg-[#0d1e36] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none">
                                            <option value="M">Homme (M)</option>
                                            <option value="F">Femme (F)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Niveau d'étude</label>
                                        <select id="new-niveau-etude" class="w-full bg-[#0d1e36] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none">
                                            <option value="Diplôme d'État (D6)">Diplôme d'État (D6)</option>
                                            <option value="Gradué / Bac+3">Gradué / Bac+3</option>
                                            <option value="Licencié / Bac+5">Licencié / Bac+5</option>
                                            <option value="Certificat Secondaire">Certificat Secondaire</option>
                                            <option value="Certificat Primaire">Certificat Primaire</option>
                                            <option value="Formation Professionnelle">Formation Professionnelle</option>
                                            <option value="Autre">Autre</option>
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Adresse de résidence</label>
                                    <input type="text" id="new-adresse" placeholder="Ex: Av. Kasa-Vubu N° 12, Q. Matonge" class="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none" />
                                </div>
                            </div>

                            <div class="grid grid-cols-2 gap-3">
                                <div id="new-email-wrapper">
                                    <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Email *</label>
                                    <input type="email" id="new-email" placeholder="nom@retrouvailles.cd" class="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none" required />
                                </div>
                                <div>
                                    <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Téléphone *</label>
                                    <input type="text" id="new-phone" placeholder="+243..." class="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none" required />
                                </div>
                            </div>

                            <!-- Mots de passe avec confirmation -->
                            <div class="grid grid-cols-2 gap-3">
                                <div>
                                    <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Créer Mot de passe *</label>
                                    <input type="text" id="new-password" value="pass2026" class="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white font-mono focus:border-emerald-400 focus:outline-none" required />
                                </div>
                                <div id="new-password-confirm-wrapper" class="hidden">
                                    <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Confirmer Mot de passe *</label>
                                    <input type="text" id="new-password-confirm" value="pass2026" class="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white font-mono focus:border-cyan-400 focus:outline-none" />
                                </div>
                            </div>

                            <!-- Photo / Webcam section -->
                            <div>
                                <label class="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Photo de l'Agent (Upload ou Prise Directe)</label>
                                <div class="flex items-center gap-3 p-3 bg-white/5 border border-white/10 rounded-2xl">
                                    <div id="photo-preview-box" class="w-14 h-14 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center overflow-hidden shrink-0">
                                        <span id="photo-placeholder" class="text-2xl">👤</span>
                                        <img id="photo-img" class="w-full h-full object-cover hidden" />
                                    </div>
                                    <div class="flex-1 space-y-1.5">
                                        <div class="flex flex-wrap gap-2">
                                            <label class="cursor-pointer px-2.5 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 rounded-lg text-xs font-bold transition flex items-center gap-1.5">
                                                <i data-lucide="upload" class="w-3.5 h-3.5"></i> Uploader Photo
                                                <input type="file" id="photo-file-input" accept="image/*" class="hidden" onchange="window.handlePhotoUpload(event)" />
                                            </label>
                                            <button type="button" onclick="window.startWebcamCapture()" class="px-2.5 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/30 text-cyan-300 rounded-lg text-xs font-bold transition flex items-center gap-1.5">
                                                <i data-lucide="camera" class="w-3.5 h-3.5"></i> Prendre Photo
                                            </button>
                                            <button type="button" id="btn-remove-photo" onclick="window.removeSelectedPhoto()" class="hidden px-2 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 rounded-lg text-xs font-bold transition">✕</button>
                                        </div>
                                        <p class="text-[10px] text-gray-400">Prise de vue du visage pour badge officiel & reconnaissance</p>
                                    </div>
                                </div>
                                <div id="webcam-container" class="hidden mt-3 p-3 bg-black/60 border border-cyan-500/40 rounded-2xl text-center space-y-2">
                                    <video id="webcam-video" autoplay playsinline class="w-full max-h-48 rounded-xl object-cover mx-auto bg-black border border-white/10"></video>
                                    <canvas id="webcam-canvas" class="hidden"></canvas>
                                    <div class="flex justify-center gap-2">
                                        <button type="button" onclick="window.captureWebcamPhoto()" class="px-3.5 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-gray-950 font-black text-xs rounded-xl flex items-center gap-1.5 transition">
                                            <i data-lucide="aperture" class="w-3.5 h-3.5"></i> Capturer
                                        </button>
                                        <button type="button" onclick="window.stopWebcamCapture()" class="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-gray-300 font-bold text-xs rounded-xl transition">
                                            Annuler
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div class="pt-4 flex items-center justify-end gap-3 border-t border-white/10">
                                <button type="button" onclick="window.stopWebcamCapture(); document.getElementById('user-create-modal').remove()" class="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-bold transition">
                                    Annuler
                                </button>
                                <button type="submit" class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-emerald-500/20 transition">
                                    Créer le Compte
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', modalHtml);
            if (window.lucide) lucide.createIcons();
            setTimeout(window.onRoleChangeCreateUser, 50);
        };

        // Sauvegarder nouvel utilisateur
        window.saveCreatedUser = async function() {
            const nom = (document.getElementById('new-nom')?.value || '').trim();
            const prenom = (document.getElementById('new-prenom')?.value || '').trim();
            const role = document.getElementById('new-role')?.value || 'Enseignant';
            const ecole = document.getElementById('new-ecole')?.value || 'Retrouvailles';
            const phone = (document.getElementById('new-phone')?.value || '').trim();
            const password = (document.getElementById('new-password')?.value || '').trim();
            const passwordConfirm = document.getElementById('new-password-confirm')?.value?.trim();
            const isSpecial = ['Réceptionniste', 'Technicien de l\'école', 'Nettoyeuse'].includes(role);
            
            if (isSpecial && passwordConfirm && password !== passwordConfirm) {
                alert("⚠️ Erreur : Le mot de passe et sa confirmation ne correspondent pas.");
                return;
            }

            let email = (document.getElementById('new-email')?.value || '').trim();
            if (!email) {
                const cleanP = prenom.toLowerCase().replace(/[^a-z0-9]/g, '') || 'agent';
                const cleanN = nom.toLowerCase().replace(/[^a-z0-9]/g, '') || 'staff';
                const ecoleDom = ecole === 'Harmonie' ? 'harmonie.cd' : 'retrouvailles.cd';
                email = `${cleanP}.${cleanN}@${ecoleDom}`;
            }

            let usersDb = JSON.parse(localStorage.getItem('hr_users_db_v2')) || [];
            if (usersDb.some(u => u.email && u.email.toLowerCase() === email.toLowerCase())) {
                alert(`Cet email/identifiant (${email}) est déjà attribué.`);
                return;
            }

            const sexe = document.getElementById('new-sexe')?.value || 'M';
            const niveauEtude = document.getElementById('new-niveau-etude')?.value || '';
            const adresse = (document.getElementById('new-adresse')?.value || '').trim();

            const newUser = {
                id: Date.now() + Math.floor(Math.random() * 1000),
                prenom: prenom,
                nom: nom,
                email: email,
                phone: phone,
                telephone: phone,
                role: role,
                ecole: ecole,
                sexe: sexe,
                niveau_etude: niveauEtude,
                adresse: adresse,
                password: password || '123456',
                mot_de_passe: password || '123456',
                photo_profil: _currentPhotoBase64,
                faceDescriptor: null,
                biometric: false,
                statut: 'Actif',
                created_at: new Date().toISOString()
            };

            usersDb.unshift(newUser);
            localStorage.setItem('hr_users_db_v2', JSON.stringify(usersDb));

            // Synchroniser avec global db.rh.comptes
            if (db && db.rh && db.rh.comptes) {
                db.rh.comptes.unshift({
                    id: newUser.id,
                    nom: newUser.nom,
                    prenom: newUser.prenom,
                    role: newUser.role,
                    statut: 'Actif',
                    ecole: newUser.ecole,
                    email: newUser.email,
                    classes: []
                });
                saveDb();
            }

            window.stopWebcamCapture();
            _currentPhotoBase64 = null;
            document.getElementById('user-create-modal')?.remove();

            // Synchroniser avec Neon DB et vérifier la réponse
            const syncRes = await syncSingleUserToServer(newUser);
            if (syncRes.ok) {
                showNotification(`Compte créé et activé sur le serveur pour ${newUser.prenom} ${newUser.nom} (${newUser.role})`, 'success');
            }
            renderGestionComptes(true);
        };

        // Table Rows HTML
        let rows = '';
        if (filteredUsers.length === 0) {
            rows = `
                <tr>
                    <td colspan="6" class="py-12 text-center text-gray-500">
                        <i data-lucide="users-round" class="w-10 h-10 mx-auto mb-2 opacity-30"></i>
                        <p class="font-bold text-sm">Aucun compte trouvé avec ces critères</p>
                    </td>
                </tr>
            `;
        } else {
            filteredUsers.forEach(u => {
                const isSuper = u.role === 'Super-Admin' || u.email.toLowerCase() === 'chadrackisoloke@gmail.com';
                const isLocalOnly = !isSuper && (!u.id || Number(u.id) > 2147483647);
                const hasFace = u.faceDescriptor && Array.isArray(u.faceDescriptor) && u.faceDescriptor.length === 128;
                
                // Badges
                let roleBadge = 'bg-gray-500/20 text-gray-300 border-gray-500/30';
                if (isSuper) roleBadge = 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-[0_0_12px_rgba(245,158,11,0.2)] font-black';
                else if (u.role.includes('Préfet') || u.role.includes('Directeur')) roleBadge = 'bg-blue-500/20 text-blue-300 border-blue-500/40 font-bold';
                else if (u.role === 'Enseignant') roleBadge = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold';
                else if (u.role === 'Comptable') roleBadge = 'bg-purple-500/20 text-purple-300 border-purple-500/40 font-bold';
                else if (u.role === 'Réceptionniste') roleBadge = 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 font-bold';
                else if (u.role === 'Technicien de l\'école') roleBadge = 'bg-amber-500/20 text-amber-300 border-amber-500/40 font-bold';
                else if (u.role === 'Nettoyeuse') roleBadge = 'bg-pink-500/20 text-pink-300 border-pink-500/40 font-bold';

                const bioBadge = hasFace 
                    ? '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"><i data-lucide="scan-face" class="w-3.5 h-3.5"></i> Empreinte Active</span>'
                    : '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-gray-500/10 text-gray-400 border border-white/5"><i data-lucide="shield-alert" class="w-3.5 h-3.5 opacity-60"></i> Non Enrôlé</span>';

                const initials = ((u.prenom || '?')[0] + (u.nom || '?')[0]).toUpperCase();
                const avatarHtml = u.photo_profil 
                    ? `<img src="${u.photo_profil}" alt="${u.prenom}" class="w-9 h-9 rounded-xl object-cover border border-white/20 shadow shrink-0" />`
                    : `<div class="w-9 h-9 rounded-xl ${isSuper ? 'bg-gradient-to-br from-amber-500 to-amber-700 text-black font-black' : 'bg-white/10 text-white font-bold'} flex items-center justify-center text-xs shadow shrink-0">${initials}</div>`;

                rows += `
                    <tr class="border-b border-white/5 hover:bg-white/[0.03] transition-all">
                        <td class="py-4 px-4">
                            <div class="flex items-center gap-3">
                                ${avatarHtml}
                                <div>
                                    <p class="font-bold text-sm text-white flex items-center gap-2">
                                        ${u.prenom || ''} ${u.nom || ''}
                                        ${isSuper ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">👑 Fondateur</span>' : ''}
                                        ${isLocalOnly ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">Local uniquement</span>' : ''}
                                    </p>
                                    <div class="flex items-center gap-2 text-xs text-gray-400">
                                        <span class="font-mono">${u.phone || u.telephone || 'Pas de tél'}</span>
                                        ${u.adresse ? `<span class="text-[10px] text-gray-400">📍 ${u.adresse}</span>` : ''}
                                    </div>
                                    ${u.niveau_etude ? `<p class="text-[10px] text-cyan-300/80 font-semibold">🎓 ${u.niveau_etude}</p>` : ''}
                                </div>
                            </div>
                        </td>
                        <td class="py-4 px-4 text-xs font-mono text-gray-300">${u.email}</td>
                        <td class="py-4 px-4">
                            <span class="inline-block px-2.5 py-1 rounded-lg text-xs border ${roleBadge}">${u.role}</span>
                            ${(u.autre_poste && u.autre_poste !== 'Non (Poste unique)' && u.autre_poste !== 'Non') ? `
                                <div class="text-[10px] text-amber-300 font-bold bg-amber-500/15 border border-amber-500/30 rounded px-2 py-0.5 mt-1 flex items-center gap-1 w-fit">
                                    <span>🏛️ Cumul :</span>
                                    <span>${u.autre_poste}</span>
                                </div>
                            ` : ''}
                        </td>
                        <td class="py-4 px-4 text-xs font-medium text-gray-300">
                            <span class="px-2 py-0.5 rounded bg-white/5 border border-white/5">${u.ecole || 'Harmonie'}</span>
                        </td>
                        <td class="py-4 px-4">${bioBadge}</td>
                        <td class="py-4 px-4 text-xs font-mono text-gray-400">
                            <span class="px-2 py-1 rounded bg-black/40 border border-white/5 select-all">${u.password || '••••••'}</span>
                        </td>
                        <td class="py-4 px-4 text-right space-x-1.5 whitespace-nowrap">
                            ${isLocalOnly ? `
                                <button onclick="syncUserToServer(${u.id})" title="Envoyer ce compte vers la base de données serveur" class="p-2 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 rounded-lg transition text-xs font-bold inline-flex items-center gap-1">
                                    <i data-lucide="cloud-upload" class="w-3.5 h-3.5"></i>
                                    Sync Serveur
                                </button>
                            ` : ''}
                            <button onclick="openEditUserModal(${u.id})" title="Modifier le compte" class="p-2 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/20 rounded-lg transition text-xs font-bold inline-flex items-center gap-1">
                                <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
                                Modifier
                            </button>
                            ${hasFace ? `
                                <button onclick="resetUserBiometrics(${u.id})" title="Réinitialiser l'empreinte faciale" class="p-2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 rounded-lg transition text-xs font-bold inline-flex items-center gap-1">
                                    <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
                                    Reset Face
                                </button>
                            ` : ''}
                            ${!isSuper ? `
                                <button onclick="deleteUserAccount(${u.id})" title="Supprimer définitivement" class="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg transition text-xs font-bold inline-flex items-center gap-1">
                                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                                    Supprimer
                                </button>
                            ` : ''}
                        </td>
                    </tr>
                `;
            });
        }

        ui.content.innerHTML = `
            <div class="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4 fade-in">
                <div>
                    <div class="flex items-center gap-3">
                        <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-700 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
                            <i data-lucide="user-cog" class="w-6 h-6"></i>
                        </div>
                        <div>
                            <h2 class="text-3xl font-black text-white uppercase tracking-tight">Gestion des Comptes</h2>
                            <p class="text-xs text-gray-400 mt-0.5 uppercase tracking-widest">Autorité Suprême d'Administration • Contrôle d'Accès & Empreintes</p>
                        </div>
                    </div>
                </div>
                <div class="flex items-center gap-2.5">
                    <button onclick="window.refreshRemoteUsers().then(() => renderGestionComptes(true))" title="Synchroniser immédiatement avec la base centrale" class="px-4 py-2.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 text-xs font-bold flex items-center gap-2 transition shadow-lg shadow-blue-500/10">
                        <i data-lucide="refresh-cw" class="w-4 h-4 text-blue-400"></i>
                        Synchroniser
                    </button>
                    <button onclick="cleanupDummyAccounts()" class="px-4 py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 text-xs font-bold flex items-center gap-2 transition shadow-lg shadow-red-500/10">
                        <i data-lucide="trash" class="w-4 h-4 text-red-400"></i>
                        Purger Comptes Fictifs
                    </button>
                    <button onclick="openCreateUserModal()" class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 transition shadow-lg shadow-emerald-500/20">
                        <i data-lucide="user-plus" class="w-4 h-4"></i>
                        Nouveau Compte
                    </button>
                </div>
            </div>

            <!-- Stats Bar -->
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6 fade-in" style="animation-delay: 0.05s">
                <div class="glass-panel p-4 rounded-2xl border border-white/5 bg-[#112240]/40">
                    <p class="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Total Comptes</p>
                    <p class="text-2xl font-black text-white mt-1">${totalUsers}</p>
                </div>
                <div class="glass-panel p-4 rounded-2xl border border-white/5 bg-[#112240]/40">
                    <p class="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">Empreintes Actives</p>
                    <p class="text-2xl font-black text-emerald-400 mt-1">${totalBioEnrolled}</p>
                </div>
                <div class="glass-panel p-4 rounded-2xl border border-white/5 bg-[#112240]/40">
                    <p class="text-[11px] font-bold text-blue-400 uppercase tracking-wider">Enseignants</p>
                    <p class="text-2xl font-black text-blue-400 mt-1">${totalEnseignants}</p>
                </div>
                <div class="glass-panel p-4 rounded-2xl border border-white/5 bg-[#112240]/40">
                    <p class="text-[11px] font-bold text-amber-400 uppercase tracking-wider">Cadres Direction</p>
                    <p class="text-2xl font-black text-amber-400 mt-1">${totalDirection}</p>
                </div>
            </div>

            <!-- Filter & Search Bar -->
            <div class="glass-panel rounded-2xl p-4 mb-6 border border-white/10 bg-[#0a192f]/60 flex flex-col md:flex-row items-center justify-between gap-4 fade-in" style="animation-delay: 0.1s">
                <div class="relative w-full md:w-80">
                    <i data-lucide="search" class="w-4 h-4 absolute left-3.5 top-3 text-gray-400"></i>
                    <input type="text" id="filter-user-search" placeholder="Rechercher par nom, email, rôle..." value="${window._userSearchQuery}" oninput="window._userSearchQuery = this.value; renderGestionComptes();" class="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-gray-500 focus:border-blue-400 focus:outline-none" />
                </div>
                <div class="flex items-center gap-3 w-full md:w-auto">
                    <select onchange="window._userFilterRole = this.value; renderGestionComptes();" class="bg-[#0d1e36] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-blue-400 focus:outline-none">
                        <option value="Tous" ${window._userFilterRole === 'Tous' ? 'selected' : ''}>Tous les Rôles</option>
                        <option value="Super-Admin" ${window._userFilterRole === 'Super-Admin' ? 'selected' : ''}>Super-Admin</option>
                        <option value="Préfet" ${window._userFilterRole === 'Préfet' ? 'selected' : ''}>Préfet</option>
                        <option value="Direction Générale" ${window._userFilterRole === 'Direction Générale' ? 'selected' : ''}>Direction Générale</option>
                        <option value="Directeur (D.P)" ${window._userFilterRole === 'Directeur (D.P)' ? 'selected' : ''}>Directeur (D.P)</option>
                        <option value="Enseignant" ${window._userFilterRole === 'Enseignant' ? 'selected' : ''}>Enseignants</option>
                        <option value="Comptable" ${window._userFilterRole === 'Comptable' ? 'selected' : ''}>Comptables</option>
                        <option value="Réceptionniste" ${window._userFilterRole === 'Réceptionniste' ? 'selected' : ''}>Réceptionnistes</option>
                        <option value="Technicien de l'école" ${window._userFilterRole === "Technicien de l'école" ? 'selected' : ''}>Techniciens</option>
                        <option value="Nettoyeuse" ${window._userFilterRole === 'Nettoyeuse' ? 'selected' : ''}>Nettoyeuses</option>
                        <option value="Parent" ${window._userFilterRole === 'Parent' ? 'selected' : ''}>Parents</option>
                    </select>
                    <select onchange="window._userFilterEcole = this.value; renderGestionComptes();" class="bg-[#0d1e36] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-blue-400 focus:outline-none">
                        <option value="Tous" ${window._userFilterEcole === 'Tous' ? 'selected' : ''}>Toutes les Écoles</option>
                        <option value="Harmonie" ${window._userFilterEcole === 'Harmonie' ? 'selected' : ''}>C.S. Harmonie</option>
                        <option value="Retrouvailles" ${window._userFilterEcole === 'Retrouvailles' ? 'selected' : ''}>G.S. Retrouvailles</option>
                    </select>
                </div>
            </div>

            <!-- Main Table Panel -->
            <div class="glass-panel rounded-2xl border border-white/10 bg-[#0a192f]/70 overflow-hidden shadow-xl fade-in" style="animation-delay: 0.15s">
                <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse">
                        <thead>
                            <tr class="border-b border-white/10 bg-white/[0.02] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                                <th class="py-3.5 px-4">Utilisateur / Contact</th>
                                <th class="py-3.5 px-4">Email / Login</th>
                                <th class="py-3.5 px-4">Rôle</th>
                                <th class="py-3.5 px-4">Établissement</th>
                                <th class="py-3.5 px-4">Statut Biométrique</th>
                                <th class="py-3.5 px-4">Mot de passe</th>
                                <th class="py-3.5 px-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-white/5 text-sm">
                            ${rows}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    // ==========================================
    // EXTRACTION DYNAMIQUE DES POINTAGES LIVE KIOSK (hr_pointages)
    // ==========================================
    function getLivePointages(ecoleActive) {
        const todayIso = new Date().toISOString().split('T')[0];
        const activeUsers = JSON.parse(localStorage.getItem('hr_users_db_v2') || '[]');
        const rawPointages = JSON.parse(localStorage.getItem('hr_pointages') || '[]');

        const todayPointages = rawPointages.filter(p => {
            const pDate = p.date ? p.date.split('T')[0] : (p.arrivee ? todayIso : '');
            return !pDate || pDate === todayIso;
        });

        function checkLate(timeStr) {
            if (!timeStr || timeStr === '--:--' || timeStr === '—') return false;
            const parts = timeStr.split(':');
            const h = parseInt(parts[0], 10), m = parseInt(parts[1], 10);
            return (h > 7) || (h === 7 && m > 30);
        }

        const list = [];
        activeUsers.forEach(u => {
            if (u.role === 'Super-Admin') return;
            if (ecoleActive !== 'Tous' && u.ecole !== ecoleActive) return;
            const fullName = (u.prenom + ' ' + u.nom).toLowerCase();
            const pt = todayPointages.find(p =>
                (p.nom && p.nom.toLowerCase() === fullName) ||
                (p.email && p.email.toLowerCase() === (u.email || '').toLowerCase())
            );
            if (pt) {
                const arrTime = pt.arrivee && pt.arrivee !== '--:--' ? pt.arrivee : null;
                list.push({
                    id: u.id,
                    nom: u.prenom + ' ' + u.nom,
                    role: u.role,
                    ecole: u.ecole || 'Retrouvailles',
                    arrivee: arrTime || '—',
                    depart: pt.depart && pt.depart !== '--:--' ? pt.depart : '—',
                    statut: arrTime ? (checkLate(arrTime) ? 'Retard' : 'Présent') : 'Absent'
                });
            } else {
                list.push({
                    id: u.id,
                    nom: u.prenom + ' ' + u.nom,
                    role: u.role,
                    ecole: u.ecole || 'Retrouvailles',
                    arrivee: '—',
                    depart: '—',
                    statut: 'Absent'
                });
            }
        });
        return list;
    }

    // ==========================================
    // RENDER: RAPPORT DE PRÉSENCE JOURNALIÈRE DÉDIÉ (SUPER-ADMIN)
    // ==========================================
    function renderPresenceJournaliere() {
        const today = new Date().toLocaleDateString('fr-FR', { weekday:'long', day:'numeric', month:'long', year:'numeric'});
        const allPointages = getLivePointages(db.ecoleActive);
        const presentCount = allPointages.filter(p => p.statut === 'Présent' || p.statut === 'Terminé').length;
        const retardCount = allPointages.filter(p => p.statut === 'Retard').length;
        const absentCount = allPointages.filter(p => p.statut === 'Absent').length;
        const totalStaff = allPointages.length;
        const rate = totalStaff > 0 ? Math.round((presentCount / totalStaff) * 100) : 0;

        ui.content.innerHTML = `
            <div class="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div class="flex items-center gap-3">
                        <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
                            <i data-lucide="calendar-check" class="w-6 h-6"></i>
                        </div>
                        <div>
                            <h2 class="text-3xl font-black text-white uppercase tracking-tight">Rapport de Présence Journalière</h2>
                            <p class="text-xs text-gray-400 mt-0.5 uppercase tracking-widest">${db.ecoleActive} — Registre Biométrique • ${today}</p>
                        </div>
                    </div>
                </div>
                <div class="flex flex-wrap items-center gap-3">
                    <button onclick="window.openPresenceScanner ? window.openPresenceScanner() : window.open('/pointage.html', '_blank')"
                        class="px-5 py-3 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-gray-950 font-black rounded-2xl text-xs flex items-center gap-2 transition shadow-lg shadow-emerald-500/20 cursor-pointer">
                        <i data-lucide="camera" class="w-4 h-4"></i> Scanner Présence
                    </button>
                    <a href="/pointage.html" target="_blank"
                        class="px-5 py-3 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 font-black rounded-2xl text-xs flex items-center gap-2 border border-cyan-500/30 transition shadow-lg">
                        <i data-lucide="scan-face" class="w-4 h-4 text-cyan-400"></i> Borne de Pointage
                    </a>
                    <button onclick="printDailyPresenceReport('${db.ecoleActive}')"
                        class="px-5 py-3 bg-white/10 hover:bg-white/20 text-white font-bold rounded-2xl text-xs flex items-center gap-2 border border-white/15 transition shadow-lg">
                        <i data-lucide="printer" class="w-4 h-4 text-emerald-400"></i> Imprimer Rapport A4
                    </button>
                    <button onclick="exportPresenceCSV('${db.ecoleActive}')"
                        class="px-5 py-3 bg-white/5 hover:bg-white/10 text-cyan-300 font-bold rounded-2xl text-xs flex items-center gap-2 border border-white/10 transition shadow-lg">
                        <i data-lucide="file-spreadsheet" class="w-4 h-4 text-cyan-400"></i> Exporter CSV
                    </button>
                </div>
            </div>

            <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <div class="glass-panel p-6 rounded-3xl border border-emerald-500/30 bg-emerald-500/5 relative overflow-hidden">
                    <div class="flex items-center justify-between mb-2">
                        <span class="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Taux d'Assiduité</span>
                        <div class="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 font-black text-xs">%</div>
                    </div>
                    <div class="text-3xl font-black text-white">${rate}%</div>
                    <div class="w-full bg-white/10 h-1.5 rounded-full mt-3 overflow-hidden">
                        <div class="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full" style="width: ${rate}%"></div>
                    </div>
                </div>
                <div class="glass-panel p-6 rounded-3xl border border-emerald-500/20 bg-emerald-500/5">
                    <div class="flex items-center justify-between mb-2">
                        <span class="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Présents</span>
                        <i data-lucide="user-check" class="w-5 h-5 text-emerald-400"></i>
                    </div>
                    <div class="text-3xl font-black text-emerald-400">${presentCount}</div>
                    <p class="text-[10px] text-gray-400 mt-2 font-medium">Arrivées validées avant 07h30</p>
                </div>
                <div class="glass-panel p-6 rounded-3xl border border-amber-500/20 bg-amber-500/5">
                    <div class="flex items-center justify-between mb-2">
                        <span class="text-[10px] font-black text-amber-400 uppercase tracking-widest">Retards</span>
                        <i data-lucide="clock" class="w-5 h-5 text-amber-400"></i>
                    </div>
                    <div class="text-3xl font-black text-amber-400">${retardCount}</div>
                    <p class="text-[10px] text-gray-400 mt-2 font-medium">Arrivées après 07h30</p>
                </div>
                <div class="glass-panel p-6 rounded-3xl border border-rose-500/20 bg-rose-500/5">
                    <div class="flex items-center justify-between mb-2">
                        <span class="text-[10px] font-black text-rose-400 uppercase tracking-widest">Absents</span>
                        <i data-lucide="user-x" class="w-5 h-5 text-rose-400"></i>
                    </div>
                    <div class="text-3xl font-black text-rose-400">${absentCount}</div>
                    <p class="text-[10px] text-gray-400 mt-2 font-medium">Non pointés ce jour</p>
                </div>
            </div>

            <div class="glass-panel p-8 rounded-[2.5rem] shadow-2xl border border-white/10 bg-[#0A192F]/80">
                <div class="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6">
                    <div>
                        <h3 class="font-black text-lg text-white uppercase tracking-wider flex items-center gap-2">
                            <i data-lucide="list-checks" class="w-5 h-5 text-emerald-400"></i> Registre Détaillé des Pointages
                        </h3>
                        <p class="text-xs text-gray-400 mt-0.5">Données en temps réel depuis la borne biométrique</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <div class="relative">
                            <i data-lucide="search" class="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"></i>
                            <input type="text" id="presence-search-input" oninput="filterPresenceTable(this.value)" placeholder="Rechercher un agent..."
                                class="pl-9 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 w-48 transition" />
                        </div>
                        <button onclick="filterPresenceByStatus('all')" class="presence-filter-btn active px-3 py-2 bg-emerald-500 text-gray-950 font-black rounded-xl text-xs transition">Tous (${totalStaff})</button>
                        <button onclick="filterPresenceByStatus('Présent')" class="presence-filter-btn px-3 py-2 bg-white/5 hover:bg-white/10 text-emerald-400 border border-white/10 rounded-xl text-xs font-bold transition">Présents (${presentCount})</button>
                        <button onclick="filterPresenceByStatus('Retard')" class="presence-filter-btn px-3 py-2 bg-white/5 hover:bg-white/10 text-amber-400 border border-white/10 rounded-xl text-xs font-bold transition">Retards (${retardCount})</button>
                        <button onclick="filterPresenceByStatus('Absent')" class="presence-filter-btn px-3 py-2 bg-white/5 hover:bg-white/10 text-rose-400 border border-white/10 rounded-xl text-xs font-bold transition">Absents (${absentCount})</button>
                    </div>
                </div>

                <div class="overflow-x-auto rounded-2xl border border-white/5">
                    <table class="w-full text-left" id="main-presence-table">
                        <thead class="text-[10px] text-gray-400 uppercase font-black tracking-widest border-b border-white/10 bg-white/5">
                            <tr>
                                <th class="py-4 px-4">Agent / Personnel</th>
                                <th class="py-4 px-4">Rôle Institutionnel</th>
                                <th class="py-4 px-4">Établissement</th>
                                <th class="py-4 px-4">Arrivée</th>
                                <th class="py-4 px-4">Départ</th>
                                <th class="py-4 px-4">Mécanisme</th>
                                <th class="py-4 px-4">Statut</th>
                                <th class="py-4 px-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-white/5 text-sm" id="presence-table-tbody">
                            ${allPointages.length === 0 ? `
                                <tr><td colspan="8" class="py-12 text-center text-gray-500">
                                    <i data-lucide="scan-face" class="w-8 h-8 mx-auto mb-2 opacity-30"></i>
                                    <p class="font-bold">Aucun pointage enregistré aujourd'hui</p>
                                    <p class="text-xs mt-1">Les agents doivent se pointer via la borne biométrique</p>
                                </td></tr>
                            ` : allPointages.map(p => {
                                const isLate = p.statut === 'Retard';
                                const isAbsent = p.statut === 'Absent';
                                const statusClass = isAbsent ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                    : (isLate ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                    : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30');
                                const roleColorsMap = {
                                    'Directeur (D.P)': 'bg-amber-500/20 text-amber-300 border border-amber-500/30',
                                    'Directeur Général': 'bg-amber-500/20 text-amber-300 border border-amber-500/30',
                                    'Préfet des Études': 'bg-purple-500/20 text-purple-300 border border-purple-500/30',
                                    'Enseignant': 'bg-blue-500/20 text-blue-300 border border-blue-500/30',
                                    'Comptable': 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                };
                                const roleBadge = roleColorsMap[p.role] || 'bg-gray-500/20 text-gray-300 border border-gray-500/30';
                                const initials = p.nom.split(' ').map(n=>n[0]||'').join('').slice(0,2).toUpperCase();
                                return `
                                    <tr class="hover:bg-white/5 transition-colors presence-row" data-statut="${p.statut}" data-name="${p.nom.toLowerCase()}">
                                        <td class="py-4 px-4">
                                            <div class="flex items-center gap-3">
                                                <div class="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-800 text-white flex items-center justify-center font-black text-sm shadow-md">${initials}</div>
                                                <div>
                                                    <p class="font-bold text-white leading-tight">${p.nom}</p>
                                                    <p class="text-xs text-gray-400 font-mono">ID-${String(p.id||0).padStart(4,'0')}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td class="py-4 px-4"><span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${roleBadge}">${p.role||'Agent'}</span></td>
                                        <td class="py-4 px-4 text-xs font-semibold text-gray-300">${p.ecole}</td>
                                        <td class="py-4 px-4 font-mono font-bold ${isAbsent?'text-gray-500':'text-emerald-300'}">${p.arrivee}</td>
                                        <td class="py-4 px-4 font-mono font-bold ${p.depart!=='—'?'text-blue-300':'text-gray-500'}">${p.depart!=='—'?p.depart:'En poste'}</td>
                                        <td class="py-4 px-4">
                                            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-white/5 border border-white/10 ${isAbsent?'text-gray-500':'text-cyan-300'}">
                                                <i data-lucide="${isAbsent?'user-x':'scan-face'}" class="w-3.5 h-3.5"></i> ${isAbsent?'Absent':'Facial IA'}
                                            </span>
                                        </td>
                                        <td class="py-4 px-4">
                                            <span class="px-3 py-1.5 rounded-full text-xs font-black uppercase tracking-wide inline-flex items-center gap-1.5 ${statusClass}">
                                                <span class="w-1.5 h-1.5 rounded-full ${isAbsent?'bg-rose-400':isLate?'bg-amber-400':'bg-emerald-400'}"></span>
                                                ${p.statut}
                                            </span>
                                        </td>
                                        <td class="py-4 px-4 text-right">
                                            <div class="flex items-center justify-end gap-1.5">
                                                <button title="Fiche Individuelle" onclick="printIndividualPresence('${p.nom}', '${p.role}', '${p.arrivee}', '${p.statut}')"
                                                    class="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-gray-400 hover:text-emerald-400 transition">
                                                    <i data-lucide="file-text" class="w-4 h-4"></i>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;

        if (window.lucide) lucide.createIcons();
    }

    // ==========================================
    // HELPERS: RAPPORT OFFICIEL & EXPORT
    // ==========================================
    window.printDailyPresenceReport = function(ecole) {
        const today = new Date().toLocaleDateString('fr-FR', { weekday:'long', day:'numeric', month:'long', year:'numeric'});
        const instName = ecole === 'Retrouvailles' ? 'GROUPE SCOLAIRE RETROUVAILLES' : 'COMPLEXE SCOLAIRE HARMONIE';
        const allPointages = getLivePointages(ecole);
        const presents = allPointages.filter(p => p.statut === 'Présent' || p.statut === 'Terminé').length;
        const retards = allPointages.filter(p => p.statut === 'Retard').length;
        const absents = allPointages.filter(p => p.statut === 'Absent').length;
        const total = allPointages.length;
        const rate = total > 0 ? Math.round((presents / total) * 100) : 0;

        const printWindow = window.open('', '', 'height=800,width=1000');
        printWindow.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
            <title>Rapport Officiel de Présence - ${ecole}</title>
            <style>
                body{font-family:'Segoe UI',Arial,sans-serif;color:#111;margin:30px;line-height:1.4}
                .header{display:flex;justify-content:space-between;align-items:center;border-bottom:3px double #000;padding-bottom:15px;margin-bottom:20px}
                .school-title{font-size:18px;font-weight:900;text-transform:uppercase;margin:0;color:#0d8b6d}
                .school-sub{font-size:11px;color:#555;text-transform:uppercase;margin-top:3px;font-weight:bold}
                .report-title{text-align:center;margin:25px 0 15px}
                .report-title h1{font-size:20px;text-transform:uppercase;font-weight:900;margin:0;text-decoration:underline}
                .report-title p{font-size:12px;font-weight:bold;color:#333;margin-top:5px}
                .stats-box{display:flex;justify-content:space-around;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:12px;margin-bottom:20px;text-align:center}
                .stat-item h4{margin:0;font-size:18px;font-weight:900;color:#0f172a}
                .stat-item p{margin:2px 0 0;font-size:10px;font-weight:bold;text-transform:uppercase;color:#64748b}
                table{width:100%;border-collapse:collapse;margin-top:10px;font-size:12px}
                th{background-color:#0f172a;color:#fff;padding:10px 8px;text-align:left;font-weight:bold;text-transform:uppercase;font-size:10px;letter-spacing:.5px;border:1px solid #0f172a}
                td{padding:8px;border:1px solid #cbd5e1}
                tr:nth-child(even){background-color:#f8fafc}
                .badge{display:inline-block;padding:3px 8px;border-radius:12px;font-size:10px;font-weight:bold;text-transform:uppercase}
                .badge-present{background:#dcfce7;color:#15803d;border:1px solid #86efac}
                .badge-retard{background:#fef3c7;color:#b45309;border:1px solid #fde68a}
                .badge-absent{background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5}
                .footer{margin-top:40px;display:flex;justify-content:space-between;page-break-inside:avoid}
                .signature-box{width:220px;text-align:center;border-top:1px solid #000;padding-top:5px;font-size:11px;font-weight:bold}
                .certif{font-size:9px;color:#666;text-align:center;margin-top:30px;font-style:italic}
                @media print{body{margin:15mm 10mm}}
            </style></head><body>
            <div class="header">
                <div>
                    <h2 class="school-title">RÉPUBLIQUE DÉMOCRATIQUE DU CONGO</h2>
                    <div class="school-sub">MINISTÈRE DE L'ÉDUCATION NATIONALE ET NOUVELLE CITOYENNETÉ</div>
                    <div class="school-sub" style="color:#0d8b6d;font-size:13px;margin-top:4px">${instName}</div>
                </div>
                <div style="text-align:right">
                    <div style="font-size:11px;font-weight:bold">SYSTÈME ERP DE SUPER-ADMINISTRATION</div>
                    <div style="font-size:10px;color:#666">Date d'édition : ${new Date().toLocaleString('fr-FR')}</div>
                    <div style="font-size:10px;color:#0d8b6d;font-weight:bold">Certification Biométrique Validée</div>
                </div>
            </div>
            <div class="report-title">
                <h1>RAPPORT OFFICIEL DE PRÉSENCE JOURNALIÈRE</h1>
                <p>Séance du ${today}</p>
            </div>
            <div class="stats-box">
                <div class="stat-item"><h4>${total}</h4><p>Effectif Total</p></div>
                <div class="stat-item"><h4 style="color:#15803d">${presents}</h4><p>Présents</p></div>
                <div class="stat-item"><h4 style="color:#b45309">${retards}</h4><p>Retards</p></div>
                <div class="stat-item"><h4 style="color:#b91c1c">${absents}</h4><p>Absents</p></div>
                <div class="stat-item"><h4 style="color:#0d8b6d">${rate}%</h4><p>Taux d'Assiduité</p></div>
            </div>
            <table>
                <thead><tr>
                    <th style="width:5%">N°</th>
                    <th style="width:30%">Nom & Prénom</th>
                    <th style="width:20%">Fonction / Rôle</th>
                    <th style="width:10%">École</th>
                    <th style="width:12%">Heure Arrivée</th>
                    <th style="width:12%">Heure Départ</th>
                    <th style="width:11%">Statut</th>
                </tr></thead>
                <tbody>
                    ${allPointages.map((p, idx) => `<tr>
                        <td style="text-align:center;font-weight:bold">${idx+1}</td>
                        <td style="font-weight:bold">${p.nom}</td>
                        <td>${p.role||'Personnel'}</td>
                        <td>${p.ecole}</td>
                        <td style="font-family:monospace;font-weight:bold">${p.arrivee}</td>
                        <td style="font-family:monospace">${p.depart!=='—'?p.depart:'En poste'}</td>
                        <td><span class="badge ${p.statut==='Absent'?'badge-absent':p.statut==='Retard'?'badge-retard':'badge-present'}">${p.statut}</span></td>
                    </tr>`).join('')}
                </tbody>
            </table>
            <div class="footer">
                <div class="signature-box">Le Superviseur RH / Direction</div>
                <div class="signature-box">Le Chef d'Établissement (Sceau & Signature)</div>
            </div>
            <div class="certif">Document généré automatiquement — Reconnaissance Faciale IA • Harmonie & Retrouvailles</div>
            </body></html>`);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => printWindow.print(), 500);
    };

    window.exportPresenceCSV = function(ecole) {
        const allPointages = getLivePointages(ecole);
        const headers = ['ID', 'Nom_Prenom', 'Role', 'Ecole', 'Arrivee', 'Depart', 'Statut', 'Methode'];
        const rows = allPointages.map(p => [
            p.id, '"' + p.nom + '"', '"' + (p.role||'Personnel') + '"', '"' + p.ecole + '"',
            p.arrivee, p.depart !== '—' ? p.depart : 'En poste', p.statut, 'Reconnaissance_Faciale_IA'
        ]);
        let csv = '\uFEFF' + headers.join(';') + '\n' + rows.map(r => r.join(';')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Rapport_Presence_${ecole}_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    window.filterPresenceByStatus = function(statut) {
        document.querySelectorAll('.presence-filter-btn').forEach(b => {
            b.classList.remove('active', 'bg-emerald-500', 'text-gray-950');
            b.classList.add('bg-white/5', 'text-gray-300');
        });
        if (event && event.target) {
            event.target.classList.add('active', 'bg-emerald-500', 'text-gray-950');
            event.target.classList.remove('bg-white/5', 'text-gray-300');
        }
        document.querySelectorAll('.presence-row').forEach(row => {
            row.style.display = (statut === 'all' || row.dataset.statut === statut) ? '' : 'none';
        });
    };

    window.filterPresenceTable = function(search) {
        const query = search.toLowerCase();
        document.querySelectorAll('.presence-row').forEach(row => {
            row.style.display = (row.dataset.name || '').includes(query) ? '' : 'none';
        });
    };

    window.printIndividualPresence = function(nom, role, arrivee, statut) {
        const today = new Date().toLocaleDateString('fr-FR', { weekday:'long', day:'numeric', month:'long', year:'numeric'});
        const printWindow = window.open('', '', 'height=600,width=800');
        printWindow.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
            <title>Fiche Individuelle - ${nom}</title>
            <style>
                body{font-family:'Segoe UI',Arial,sans-serif;color:#111;margin:40px;line-height:1.5}
                .card{border:2px solid #0f172a;border-radius:12px;padding:25px}
                .header{text-align:center;border-bottom:2px solid #cbd5e1;padding-bottom:15px;margin-bottom:20px}
                .header h2{margin:0;font-size:16px;text-transform:uppercase;color:#0d8b6d}
                .header h1{margin:5px 0 0;font-size:20px;text-transform:uppercase;font-weight:900}
                .label{font-weight:bold;color:#475569;text-transform:uppercase;font-size:10px}
                .val{font-size:14px;font-weight:bold;margin-top:2px}
                .status-stamp{border:3px solid;padding:8px 15px;border-radius:8px;font-size:16px;font-weight:900;text-transform:uppercase;display:inline-block;transform:rotate(-3deg);margin:15px 0}
                .stamp-present{border-color:#15803d;color:#15803d}
                .stamp-retard{border-color:#b45309;color:#b45309}
                .stamp-absent{border-color:#b91c1c;color:#b91c1c}
                .footer-sigs{display:flex;justify-content:space-between;margin-top:40px;padding-top:20px;border-top:1px solid #e2e8f0}
                .sig-box{text-align:center;width:45%;font-size:12px}
                .sig-line{margin-top:40px;border-top:1px dashed #94a3b8;padding-top:5px;font-weight:bold}
                .certif{font-size:9px;color:#64748b;text-align:center;margin-top:15px;font-style:italic}
            </style></head><body>
            <div class="card">
                <div class="header">
                    <h2>Ministère de l'Éducation Nationale — R.D.C.</h2>
                    <h1>FICHE INDIVIDUELLE DE POINTAGE BIOMÉTRIQUE</h1>
                    <p style="font-size:11px;color:#64748b;margin-top:4px">Séance officielle du ${today}</p>
                </div>
                <table style="width:100%;font-size:13px;border-collapse:collapse">
                    <tr>
                        <td style="padding:10px 0;width:50%"><span class="label">Agent du Personnel :</span><div class="val">${nom}</div></td>
                        <td style="padding:10px 0"><span class="label">Rôle / Fonction :</span><div class="val">${role}</div></td>
                    </tr>
                    <tr>
                        <td style="padding:10px 0"><span class="label">Heure de Pointage :</span><div class="val" style="font-family:monospace;font-size:18px">${arrivee||'—'}</div></td>
                        <td style="padding:10px 0"><span class="label">Mécanisme :</span><div class="val">Reconnaissance Faciale IA ✓</div></td>
                    </tr>
                </table>
                <div style="text-align:center;margin:20px 0">
                    <div class="status-stamp stamp-${statut==='Absent'?'absent':statut==='Retard'?'retard':'present'}">Pointage : ${statut}</div>
                </div>
                <div class="footer-sigs">
                    <div class="sig-box">Signature de l'Agent<div class="sig-line"></div></div>
                    <div class="sig-box">Visa de la Direction (RH)<div class="sig-line"></div></div>
                </div>
                <div class="certif">Empreinte faciale validée à 128 dimensions — Certifié conforme • Plateforme Harmonie-Retrouvailles</div>
            </div></body></html>`);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => printWindow.print(), 500);
    };

    async function renderClasseVirtuelle() {
        let sessions = [];
        try {
            const res = await fetch('/api/visio');
            if (res.ok) sessions = await res.json();
        } catch(e) { console.error('Erreur fetch visio', e); }
        ui.content.innerHTML = `
            <div class="mb-6">
                <div class="flex items-center justify-between flex-wrap gap-4 mb-6">
                    <div>
                        <h3 class="text-2xl font-black uppercase tracking-tight text-white flex items-center gap-3">
                            <span class="w-10 h-10 rounded-2xl bg-amber-500/20 flex items-center justify-center"><i data-lucide="video" class="w-5 h-5 text-amber-400"></i></span>
                            Classe Virtuelle & Visioconférence EPST
                        </h3>
                        <p class="text-xs text-gray-400 mt-1 uppercase tracking-widest">Supervision Super-Admin & Lancement de séances CS Harmonie & GS Retrouvailles</p>
                    </div>
                    <div class="flex items-center gap-2 px-4 py-2 bg-amber-500/10 border border-amber-500/30 rounded-xl">
                        <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                        <span class="text-xs font-black text-amber-400 uppercase tracking-widest">Visioconférence Intégrée</span>
                    </div>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div class="bg-[#0A192F]/80 backdrop-blur-xl border border-white/10 p-6 rounded-3xl space-y-4 shadow-xl">
                        <h4 class="font-black text-sm uppercase tracking-widest text-gray-300 flex items-center gap-2">
                            <i data-lucide="plus-circle" class="w-4 h-4 text-amber-400"></i> Créer / Lancer une Séance
                        </h4>
                        <div>
                            <label class="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Classe / Auditoire *</label>
                            <input id="vac-classe" type="text" placeholder="ex : 4ème Humanités / Réunion Direction"
                                class="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50" />
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Objet / Cours *</label>
                            <input id="vac-objet" type="text" placeholder="ex : Conseil Pédagogique / Mathématiques"
                                class="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50" />
                        </div>
                        <button id="vac-start"
                            class="w-full py-4 bg-gradient-to-r from-amber-500 to-amber-600 text-white font-black rounded-2xl shadow-lg hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 text-sm uppercase tracking-wider cursor-pointer">
                            <i data-lucide="play" class="w-4 h-4"></i> Lancer la Visioconférence
                        </button>
                    </div>

                    <div class="lg:col-span-2 space-y-6">
                        <div id="vac-container" class="hidden bg-[#0A192F]/80 backdrop-blur-xl border border-amber-500/30 p-6 rounded-3xl shadow-xl">
                            <div class="flex items-center justify-between mb-4">
                                <h4 class="font-black text-sm uppercase tracking-widest text-amber-400 flex items-center gap-2">
                                    <span class="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span> Séance en Direct
                                </h4>
                                <button id="vac-stop" class="px-4 py-2 bg-red-500/20 text-red-400 border border-red-500/30 rounded-xl text-xs font-black hover:bg-red-500/40 transition flex items-center gap-2 cursor-pointer">
                                    <i data-lucide="square" class="w-3 h-3"></i> Fermer la Visioconférence
                                </button>
                            </div>
                            <div id="jitsi-admin-meet" class="w-full rounded-2xl overflow-hidden" style="height:420px;background:#0a0f1e;"></div>
                        </div>

                        <div class="bg-[#0A192F]/80 backdrop-blur-xl border border-white/10 p-6 rounded-3xl shadow-xl">
                            <h4 class="font-black text-sm uppercase tracking-widest text-gray-300 mb-4 flex items-center gap-2">
                                <i data-lucide="history" class="w-4 h-4 text-blue-400"></i>
                                Toutes les Séances Virtuelles (${sessions.length})
                            </h4>
                            <div class="space-y-3">
                                ${sessions.length === 0 ? `
                                    <div class="text-center py-10 text-gray-500">
                                        <i data-lucide="video-off" class="w-10 h-10 mx-auto mb-3 opacity-30"></i>
                                        <p class="text-sm font-medium">Aucune séance enregistrée pour le moment</p>
                                        <p class="text-xs mt-1 opacity-60">Les cours virtuels lancés par la Direction ou les Professeurs apparaîtront ici.</p>
                                    </div>
                                ` : sessions.slice(0, 15).map(s => `
                                    <div class="flex items-center justify-between p-4 bg-white/5 border border-white/5 rounded-2xl hover:bg-white/10 transition">
                                        <div class="flex items-center gap-3">
                                            <div class="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center">
                                                <i data-lucide="video" class="w-5 h-5 text-amber-400"></i>
                                            </div>
                                            <div>
                                                <p class="text-sm font-bold text-white">${s.subject || s.matiere || 'Séance'} — ${s.className || s.classe || ''}</p>
                                                <p class="text-xs text-gray-400 mt-0.5">${s.teacher || s.enseignant || 'Direction'} • ${s.createdAt || s.date || ''}</p>
                                            </div>
                                        </div>
                                        <button onclick="window.rejoindreClasseAdmin('${s.roomName || ''}')" class="px-3.5 py-1.5 rounded-xl text-xs font-bold ${s.active ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30' : 'bg-gray-700/50 text-gray-400 border border-gray-700'}">
                                            ${s.active ? 'Rejoindre ▶' : 'Terminée'}
                                        </button>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        setTimeout(bindVCEventsAdmin, 50);
    }

    function bindVCEventsAdmin() {
        const startBtn = document.getElementById('vac-start');
        const stopBtn = document.getElementById('vac-stop');

        if (startBtn) {
            startBtn.onclick = async () => {
                const classe = document.getElementById('vac-classe')?.value?.trim();
                const objet = document.getElementById('vac-objet')?.value?.trim();
                if (!classe || !objet) { alert("Veuillez renseigner la classe et l'objet de la séance."); return; }
                const roomName = ('HR-Admin-' + classe + '-' + objet + '-' + Date.now()).replace(/[^a-zA-Z0-9-]/g, '-');
                
                try {
                    await fetch('/api/visio', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ room_name: roomName, titre: objet, initiateur: 'Direction (Super-Admin)', cibles: classe })
                    });
                } catch(e) { console.error('Erreur API visio', e); }

                window.rejoindreClasseAdmin(roomName);
                startBtn.disabled = true;
                startBtn.classList.add('opacity-50', 'cursor-not-allowed');
            };
        }

        if (stopBtn) {
            stopBtn.onclick = async () => {
                const container = document.getElementById('vac-container');
                const meetDiv = document.getElementById('jitsi-admin-meet');
                if (meetDiv) meetDiv.innerHTML = '';
                if (container) container.classList.add('hidden');
                if (startBtn) { startBtn.disabled = false; startBtn.classList.remove('opacity-50', 'cursor-not-allowed'); }

                try {
                    const res = await fetch('/api/visio');
                    if (res.ok) {
                        const sessions = await res.json();
                        for (let s of sessions) {
                            await fetch('/api/visio', {
                                method: 'DELETE',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ room_name: s.room_name })
                            });
                        }
                    }
                } catch(e) {}
            };
        }
    }

    window.rejoindreClasseAdmin = function(roomName) {
        if (!roomName) return;
        const container = document.getElementById('vac-container');
        const meetDiv = document.getElementById('jitsi-admin-meet');
        if (container) container.classList.remove('hidden');
        if (meetDiv && window.JitsiMeetExternalAPI) {
            meetDiv.innerHTML = '';
            new window.JitsiMeetExternalAPI('meet.jit.si', {
                roomName,
                width: '100%',
                height: 420,
                parentNode: meetDiv,
                userInfo: { displayName: 'Super-Admin EPST' },
                configOverwrite: { startWithAudioMuted: false, startWithVideoMuted: false }
            });
        } else if (meetDiv) {
            meetDiv.innerHTML = `<div class="flex flex-col items-center justify-center h-full text-gray-400 gap-4">
                <i data-lucide="video" class="w-16 h-16 opacity-30 text-amber-400"></i>
                <p class="text-sm font-bold text-white">Salle de classe : ${roomName}</p>
                <a href="https://meet.jit.si/${encodeURIComponent(roomName)}" target="_blank"
                   class="px-6 py-3 bg-amber-500 hover:bg-amber-400 text-gray-950 font-black rounded-xl transition text-sm">
                    Ouvrir CS Harmonie & GS Retrouvailles
                </a></div>`;
            if (window.lucide) lucide.createIcons();
        }
    };

});

    // ==========================================
    // MENU SUPERVISION: DIRECTION GÉNÉRALE
    // ==========================================
    window.toggleDirectionGeneraleMenu = function(e) {
        if (e) e.stopPropagation();
        const el = document.getElementById('dropdown-direction-generale');
        if (el) el.classList.toggle('hidden');
    };
    document.addEventListener('click', function(e) {
        const btn = document.getElementById('btn-direction-generale');
        const menu = document.getElementById('dropdown-direction-generale');
        if (btn && menu && !btn.contains(e.target) && !menu.contains(e.target)) {
            menu.classList.add('hidden');
        }
    });

// ==========================================
// MODULE HAUTE GAMME : SUPERVISION CORPS ENSEIGNANT
// ==========================================

(function() {

    // --- Helpers : récupérer les enseignants ---
    function getAllEnseignants() {
        const roleEns = ['Enseignant', 'Professeur', 'Instituteur', 'Institutrice', 'Enseignante'];
        let all = [];

        // Source 1 : hr_users_db_v2
        try {
            const raw = JSON.parse(localStorage.getItem('hr_users_db_v2') || '[]');
            raw.forEach(u => {
                if (roleEns.includes(u.role)) {
                    all.push({
                        id: u.email || u.login || (u.prenom + '_' + u.nom),
                        nom: (u.nom || '').toUpperCase(),
                        prenom: u.prenom || '',
                        email: u.email || u.login || '',
                        telephone: u.telephone || '',
                        role: u.role || 'Enseignant',
                        statut: u.statut || 'Actif',
                        ecole: u.ecole || '',
                        diplome: u.diplome || u.niveauEtudes || '',
                        source: 'users_db'
                    });
                }
            });
        } catch(e) {}

        // Source 2 : admin_db rh.comptes (toutes écoles)
        try {
            const adminDb = JSON.parse(localStorage.getItem('admin_db') || '{}');
            const comptes = (adminDb.rh && adminDb.rh.comptes) ? adminDb.rh.comptes : [];
            comptes.forEach(c => {
                if (roleEns.includes(c.role)) {
                    const exists = all.find(a => a.email === (c.email || c.login));
                    if (!exists) {
                        all.push({
                            id: c.id || c.email || c.login,
                            nom: (c.nom || '').toUpperCase(),
                            prenom: c.prenom || '',
                            email: c.email || c.login || '',
                            telephone: c.telephone || '',
                            role: c.role || 'Enseignant',
                            statut: c.statut || 'Actif',
                            ecole: c.ecole || '',
                            diplome: c.diplome || '',
                            source: 'admin_db'
                        });
                    }
                }
            });
        } catch(e) {}

        // Source 3 : hr_affectations_db — ajouter enseignants qui ont des affectations mais pas de compte
        try {
            const aff = JSON.parse(localStorage.getItem('hr_affectations_db') || '[]');
            aff.forEach(a => {
                const exists = all.find(e => e.email === a.teacherEmail || e.nom + ' ' + e.prenom === a.teacherName);
                if (!exists && a.teacherName) {
                    const parts = a.teacherName.trim().split(' ');
                    all.push({
                        id: a.teacherEmail || a.teacherName,
                        nom: (parts[0] || '').toUpperCase(),
                        prenom: parts.slice(1).join(' ') || '',
                        email: a.teacherEmail || '',
                        telephone: '',
                        role: 'Enseignant',
                        statut: 'Actif',
                        ecole: a.ecole || '',
                        diplome: '',
                        source: 'affectations'
                    });
                }
            });
        } catch(e) {}

        // Dédoublonnage par email
        const seen = new Set();
        return all.filter(e => {
            const key = e.email || (e.nom + e.prenom);
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }

    function getAffectationsPour(enseignant) {
        try {
            const aff = JSON.parse(localStorage.getItem('hr_affectations_db') || '[]');
            return aff.filter(a =>
                a.teacherEmail === enseignant.email ||
                a.teacherName === (enseignant.nom + ' ' + enseignant.prenom) ||
                a.teacherName === (enseignant.prenom + ' ' + enseignant.nom)
            );
        } catch(e) { return []; }
    }

    function getInspectionsPour(enseignant) {
        try {
            const ins = JSON.parse(localStorage.getItem('hr_inspections_db') || '[]');
            return ins.filter(i =>
                i.teacherEmail === enseignant.email ||
                i.teacherName === (enseignant.nom + ' ' + enseignant.prenom)
            );
        } catch(e) { return []; }
    }

    // --- Etat interne ---
    let currentView = 'accueil'; // 'accueil' | 'annuaire' | 'fiche'
    let allEnseignants = [];

    // ==========================================
    // OPEN / CLOSE
    // ==========================================
    window.openSupervisionEnseignantsModal = function(e) {
        if (e) { e.stopPropagation(); e.preventDefault(); }
        const dropdown = document.getElementById('dropdown-direction-generale');
        if (dropdown) dropdown.classList.add('hidden');

        const modal = document.getElementById('modal-supervision-enseignants');
        if (!modal) return;
        modal.classList.remove('hidden');
        modal.classList.add('flex');

        // Charger les données
        allEnseignants = getAllEnseignants();

        // Reset
        currentView = 'accueil';
        clearEnseignantSearch();
        const toggleIcon = document.getElementById('btn-toggle-icon');
        const toggleText = document.getElementById('btn-toggle-text');
        if (toggleIcon) toggleIcon.textContent = '📋';
        if (toggleText) toggleText.textContent = 'Liste de tous les enseignants';

        // Populer les chips de suggestions
        _renderSuggestions(allEnseignants);

        // Afficher l'écran d'accueil
        _renderAccueil();

        if (window.lucide) lucide.createIcons();
    };

    window.closeSupervisionEnseignantsModal = function() {
        const modal = document.getElementById('modal-supervision-enseignants');
        if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
        clearEnseignantSearch();
    };

    window.toggleEnseignantsView = function() {
        const toggleIcon = document.getElementById('btn-toggle-icon');
        const toggleText = document.getElementById('btn-toggle-text');
        if (currentView !== 'annuaire') {
            currentView = 'annuaire';
            if (toggleIcon) toggleIcon.textContent = '🔍';
            if (toggleText) toggleText.textContent = 'Recherche individuelle';
            clearEnseignantSearch();
            renderAnnuaireEnseignants();
        } else {
            currentView = 'accueil';
            if (toggleIcon) toggleIcon.textContent = '📋';
            if (toggleText) toggleText.textContent = 'Liste de tous les enseignants';
            clearEnseignantSearch();
            _renderAccueil();
        }
    };

    // ==========================================
    // RECHERCHE
    // ==========================================
    window.onSearchEnseignantInput = function(val) {
        const clearBtn = document.getElementById('btn-clear-enseignant-search');
        if (clearBtn) clearBtn.classList.toggle('hidden', !val.trim());
        if (!val.trim()) {
            if (currentView === 'annuaire') renderAnnuaireEnseignants();
            else _renderAccueil();
            return;
        }
        const q = val.toLowerCase().trim();
        const matches = allEnseignants.filter(e =>
            (e.nom + ' ' + e.prenom).toLowerCase().includes(q) ||
            (e.prenom + ' ' + e.nom).toLowerCase().includes(q) ||
            (e.email && e.email.toLowerCase().includes(q))
        );
        if (matches.length === 1) {
            renderFicheEnseignant(matches[0]);
        } else if (matches.length > 1) {
            _renderResultsList(matches);
        } else {
            _renderNotFound(val);
        }
    };

    window.clearEnseignantSearch = function() {
        const inp = document.getElementById('search-enseignant-input');
        if (inp) inp.value = '';
        const clearBtn = document.getElementById('btn-clear-enseignant-search');
        if (clearBtn) clearBtn.classList.add('hidden');
        if (currentView === 'annuaire') renderAnnuaireEnseignants();
        else _renderAccueil();
    };

    window.searchEnseignantByChip = function(nom) {
        const inp = document.getElementById('search-enseignant-input');
        if (inp) { inp.value = nom; inp.dispatchEvent(new Event('input')); }
        window.onSearchEnseignantInput(nom);
    };

    // ==========================================
    // SUGGESTIONS CHIPS
    // ==========================================
    function _renderSuggestions(enseignants) {
        const container = document.getElementById('search-suggestions-container');
        if (!container) return;
        const chips = enseignants.slice(0, 8).map(e =>
            `<button type="button" onclick="searchEnseignantByChip('${e.nom}')"
                class="px-3 py-1 rounded-full bg-amber-500/10 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-bold transition">
                ${e.nom}${e.prenom ? ' ' + e.prenom.charAt(0) + '.' : ''}
            </button>`
        ).join('');
        container.innerHTML = `<span class="text-[11px] text-gray-400 font-semibold uppercase tracking-wider mr-1">Suggestions rapides :</span>
        ${chips || '<span class="text-xs text-gray-500 italic">Aucun enseignant enregistré</span>'}`;
    }

    // ==========================================
    // VUE ACCUEIL
    // ==========================================
    function _renderAccueil() {
        const body = document.getElementById('enseignants-modal-content');
        if (!body) return;
        const total = allEnseignants.length;
        const actifs = allEnseignants.filter(e => e.statut === 'Actif' || !e.statut).length;

        // Stats par école
        const harmonie = allEnseignants.filter(e => (e.ecole || '').toLowerCase().includes('harmonie')).length;
        const retrouvailles = allEnseignants.filter(e => (e.ecole || '').toLowerCase().includes('retrouvaille')).length;

        if (total === 0) {
            body.innerHTML = `
            <div class="flex flex-col items-center justify-center py-16 gap-4 text-center">
                <div class="w-20 h-20 rounded-3xl bg-amber-500/10 flex items-center justify-center text-5xl">👨‍🏫</div>
                <div>
                    <p class="text-white font-bold text-lg">Aucun enseignant enregistré</p>
                    <p class="text-gray-400 text-sm mt-1">Utilisez le module RH pour créer des comptes enseignants.</p>
                </div>
                <button onclick="toggleEnseignantsView()"
                    class="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-gray-950 font-black rounded-xl text-sm transition">
                    Voir l'annuaire complet
                </button>
            </div>`;
            return;
        }

        body.innerHTML = `
        <!-- KPI Row -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
            ${_kpiCard('👨‍🏫', 'Personnel Total', total, 'amber')}
            ${_kpiCard('✅', 'Enseignants Actifs', actifs, 'emerald')}
            ${_kpiCard('🏫', 'CS Harmonie', harmonie || '—', 'blue')}
            ${_kpiCard('🎓', 'GS Retrouvailles', retrouvailles || '—', 'purple')}
        </div>

        <!-- Accès rapides -->
        <div class="mt-2">
            <h4 class="text-xs text-gray-400 uppercase tracking-widest font-bold mb-3">Accès rapide — Enseignants récents</h4>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                ${allEnseignants.slice(0, 6).map(e => _miniCard(e)).join('')}
            </div>
        </div>

        <!-- CTA Annuaire complet -->
        <div class="mt-2 flex justify-center">
            <button onclick="toggleEnseignantsView()"
                class="px-8 py-3 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-gray-950 font-black rounded-2xl text-sm shadow-lg shadow-amber-500/20 transition flex items-center gap-2">
                📋 Voir l'annuaire complet (${total} enseignants)
            </button>
        </div>`;
    }

    function _kpiCard(icon, label, val, color) {
        const colors = {
            amber: 'from-amber-500/20 to-amber-500/5 border-amber-500/30 text-amber-400',
            emerald: 'from-emerald-500/20 to-emerald-500/5 border-emerald-500/30 text-emerald-400',
            blue: 'from-blue-500/20 to-blue-500/5 border-blue-500/30 text-blue-400',
            purple: 'from-purple-500/20 to-purple-500/5 border-purple-500/30 text-purple-400',
        };
        return `<div class="bg-gradient-to-br ${colors[color]} border rounded-2xl p-4 flex flex-col gap-1">
            <span class="text-2xl">${icon}</span>
            <span class="text-2xl font-black text-white">${val}</span>
            <span class="text-[11px] font-semibold uppercase tracking-wider text-gray-400">${label}</span>
        </div>`;
    }

    function _miniCard(e) {
        return `<button type="button" onclick="searchEnseignantByChip('${e.nom}')"
            class="flex items-center gap-3 p-3 rounded-2xl bg-white/5 hover:bg-amber-500/10 border border-white/10 hover:border-amber-500/30 transition text-left w-full group">
            <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/30 to-yellow-600/20 flex items-center justify-center text-lg font-black text-amber-400 shrink-0 group-hover:from-amber-500/50 transition">
                ${(e.prenom || e.nom || '?').charAt(0).toUpperCase()}
            </div>
            <div class="min-w-0">
                <p class="text-sm font-bold text-white truncate">${e.nom} ${e.prenom}</p>
                <p class="text-xs text-gray-400 truncate">${e.role}${e.ecole ? ' · ' + e.ecole : ''}</p>
            </div>
            <span class="ml-auto text-gray-600 group-hover:text-amber-400 text-lg transition">›</span>
        </button>`;
    }

    // ==========================================
    // VUE ANNUAIRE
    // ==========================================
    window.renderAnnuaireEnseignants = function() {
        currentView = 'annuaire';
        const body = document.getElementById('enseignants-modal-content');
        if (!body) return;
        if (allEnseignants.length === 0) { _renderAccueil(); return; }

        body.innerHTML = `
        <div class="flex items-center justify-between mb-4">
            <h4 class="text-sm font-black text-white uppercase tracking-widest">Annuaire Complet</h4>
            <span class="text-xs text-amber-400 font-bold bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-full">${allEnseignants.length} enseignant${allEnseignants.length > 1 ? 's' : ''}</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            ${allEnseignants.map(e => _annuaireCard(e)).join('')}
        </div>`;
    };

    function _annuaireCard(e) {
        const aff = getAffectationsPour(e);
        const heures = aff.reduce((s, a) => s + (parseFloat(a.weeklyHours) || 0), 0);
        const cours = [...new Set(aff.map(a => a.course).filter(Boolean))];
        const statutColor = (e.statut === 'Inactif' || e.statut === 'Suspendu') ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';

        return `<button type="button" onclick='_openFicheFromAnnuaire(${JSON.stringify(e.id)})'
            class="flex flex-col gap-3 p-4 rounded-2xl bg-white/5 hover:bg-[#112240] border border-white/10 hover:border-amber-500/30 transition text-left w-full group">
            <div class="flex items-center gap-3">
                <div class="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-600 flex items-center justify-center font-black text-gray-950 text-xl shrink-0">
                    ${(e.prenom || e.nom || '?').charAt(0).toUpperCase()}
                </div>
                <div class="min-w-0 flex-1">
                    <p class="text-sm font-black text-white truncate">${e.nom} ${e.prenom}</p>
                    <p class="text-xs text-amber-400 font-semibold">${e.role}</p>
                </div>
                <span class="text-gray-500 group-hover:text-amber-400 text-xl transition">›</span>
            </div>
            <div class="flex flex-wrap gap-1.5 text-[10px]">
                <span class="px-2 py-0.5 rounded-full border ${statutColor} font-bold">${e.statut || 'Actif'}</span>
                ${e.ecole ? `<span class="px-2 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 font-semibold">${e.ecole}</span>` : ''}
                ${heures ? `<span class="px-2 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 font-semibold">${heures}h/sem</span>` : ''}
                ${cours.length ? `<span class="px-2 py-0.5 rounded-full bg-gray-700/60 border border-white/10 text-gray-300 font-semibold">${cours.slice(0, 2).join(', ')}${cours.length > 2 ? '…' : ''}</span>` : ''}
            </div>
        </button>`;
    }

    window._openFicheFromAnnuaire = function(id) {
        const e = allEnseignants.find(x => x.id == id || x.id === id);
        if (e) renderFicheEnseignant(e);
    };

    // ==========================================
    // LISTE RÉSULTATS (multi-match)
    // ==========================================
    function _renderResultsList(matches) {
        const body = document.getElementById('enseignants-modal-content');
        if (!body) return;
        body.innerHTML = `
        <div class="flex items-center justify-between mb-4">
            <h4 class="text-sm font-black text-white uppercase tracking-widest">${matches.length} résultat${matches.length > 1 ? 's' : ''} trouvé${matches.length > 1 ? 's' : ''}</h4>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${matches.map(e => _annuaireCard(e)).join('')}
        </div>`;
    }

    function _renderNotFound(query) {
        const body = document.getElementById('enseignants-modal-content');
        if (!body) return;
        body.innerHTML = `
        <div class="flex flex-col items-center justify-center py-14 gap-4 text-center">
            <div class="text-5xl">🔍</div>
            <div>
                <p class="text-white font-bold">Aucun résultat pour <span class="text-amber-400">"${query}"</span></p>
                <p class="text-gray-400 text-sm mt-1">Vérifiez l'orthographe ou utilisez une suggestion ci-dessus.</p>
            </div>
        </div>`;
    }

    // ==========================================
    // FICHE DÉTAILLÉE HAUTE GAMME
    // ==========================================
    window.renderFicheEnseignant = function(e) {
        currentView = 'fiche';
        const body = document.getElementById('enseignants-modal-content');
        if (!body) return;

        const aff = getAffectationsPour(e);
        const ins = getInspectionsPour(e);
        const heuresTotal = aff.reduce((s, a) => s + (parseFloat(a.weeklyHours) || 0), 0);
        const cours = [...new Set(aff.map(a => a.course).filter(Boolean))];
        const classes = [...new Set(aff.map(a => a.classe).filter(Boolean))];
        const statutColor = (e.statut === 'Inactif' || e.statut === 'Suspendu')
            ? 'from-red-500/20 to-red-500/5 border-red-500/30 text-red-400'
            : 'from-emerald-500/20 to-emerald-500/5 border-emerald-500/30 text-emerald-400';

        body.innerHTML = `
        <!-- Retour -->
        <button type="button" onclick="clearEnseignantSearch()"
            class="flex items-center gap-2 text-xs text-gray-400 hover:text-amber-400 font-bold uppercase tracking-wider transition mb-4">
            ← Retour
        </button>

        <!-- Hero Card -->
        <div class="relative bg-gradient-to-br from-[#112240] to-[#0A192F] border border-amber-500/30 rounded-3xl overflow-hidden shadow-2xl">
            <!-- Gradient déco -->
            <div class="absolute inset-0 bg-gradient-to-br from-amber-500/5 via-transparent to-purple-500/5 pointer-events-none"></div>
            <div class="absolute top-0 right-0 w-64 h-64 rounded-full bg-amber-500/5 blur-3xl pointer-events-none -translate-y-1/2 translate-x-1/2"></div>

            <div class="relative p-6 sm:p-8 flex flex-col sm:flex-row gap-6 items-start sm:items-center">
                <!-- Avatar -->
                <div class="relative shrink-0">
                    <div class="w-24 h-24 rounded-3xl bg-gradient-to-br from-amber-500 to-yellow-600 flex items-center justify-center font-black text-gray-950 text-4xl shadow-xl shadow-amber-500/30">
                        ${(e.prenom || e.nom || '?').charAt(0).toUpperCase()}
                    </div>
                    <span class="absolute -bottom-2 -right-2 text-2xl">${e.role === 'Institutrice' || e.role === 'Enseignante' ? '👩‍🏫' : '👨‍🏫'}</span>
                </div>

                <!-- Identité -->
                <div class="flex-1 min-w-0">
                    <div class="flex flex-wrap items-center gap-2 mb-2">
                        <span class="text-[10px] font-black uppercase tracking-widest text-amber-400 bg-amber-500/10 border border-amber-500/30 px-3 py-0.5 rounded-full">${e.role}</span>
                        <span class="text-[10px] font-bold px-3 py-0.5 rounded-full border bg-gradient-to-r ${statutColor}">${e.statut || 'Actif'}</span>
                        ${e.ecole ? `<span class="text-[10px] font-semibold px-3 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400">${e.ecole}</span>` : ''}
                    </div>
                    <h2 class="text-3xl sm:text-4xl font-black text-white tracking-tight">${e.nom}</h2>
                    <p class="text-xl text-amber-300 font-semibold">${e.prenom}</p>
                </div>
            </div>
        </div>

        <!-- Grille Infos Contact + Stats -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">

            <!-- Coordonnées -->
            <div class="bg-white/5 border border-white/10 rounded-2xl p-5">
                <h4 class="text-xs font-black uppercase tracking-widest text-amber-400 mb-4 flex items-center gap-2">
                    <span>📋</span> Identité & Contact
                </h4>
                <div class="space-y-3">
                    ${_infoRow('📧', 'Email / Login', e.email || '—')}
                    ${_infoRow('📱', 'Téléphone', e.telephone || '—')}
                    ${_infoRow('🎓', 'Diplôme / Niveau', e.diplome || 'Non renseigné')}
                    ${_infoRow('🏫', 'École', e.ecole || 'Non renseigné')}
                </div>
            </div>

            <!-- Stats Charge -->
            <div class="bg-white/5 border border-white/10 rounded-2xl p-5">
                <h4 class="text-xs font-black uppercase tracking-widest text-purple-400 mb-4 flex items-center gap-2">
                    <span>⏱️</span> Charge Horaire
                </h4>
                <div class="space-y-3">
                    ${_infoRow('📚', 'Cours dispensés', cours.length ? cours.join(', ') : 'Non renseigné')}
                    ${_infoRow('🏛️', 'Classes', classes.length ? classes.join(', ') : 'Non renseigné')}
                    ${_infoRow('⏰', 'Heures / semaine', heuresTotal ? heuresTotal + 'h' : 'Non renseigné')}
                    ${_infoRow('📋', 'Nb affectations', aff.length || '0')}
                </div>
            </div>
        </div>

        <!-- Tableau Affectations Détaillé -->
        ${aff.length > 0 ? `
        <div class="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
            <div class="px-5 py-4 border-b border-white/10 flex items-center justify-between">
                <h4 class="text-xs font-black uppercase tracking-widest text-blue-400 flex items-center gap-2">
                    <span>🗓️</span> Planning des Cours
                </h4>
                <span class="text-xs text-gray-400 font-semibold">${aff.length} affectation${aff.length > 1 ? 's' : ''}</span>
            </div>
            <div class="overflow-x-auto">
                <table class="w-full text-sm">
                    <thead>
                        <tr class="border-b border-white/5">
                            <th class="text-left py-3 px-4 text-[11px] font-black uppercase tracking-wider text-gray-400">Cours</th>
                            <th class="text-left py-3 px-4 text-[11px] font-black uppercase tracking-wider text-gray-400">Classe</th>
                            <th class="text-left py-3 px-4 text-[11px] font-black uppercase tracking-wider text-gray-400">Jour</th>
                            <th class="text-left py-3 px-4 text-[11px] font-black uppercase tracking-wider text-gray-400">Horaire</th>
                            <th class="text-right py-3 px-4 text-[11px] font-black uppercase tracking-wider text-gray-400">H/sem</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${aff.map((a, i) => `
                        <tr class="${i % 2 === 0 ? 'bg-white/3' : ''} hover:bg-amber-500/5 transition">
                            <td class="py-3 px-4 font-semibold text-white">${a.course || '—'}</td>
                            <td class="py-3 px-4 text-blue-300">${a.classe || '—'}</td>
                            <td class="py-3 px-4 text-gray-300">${a.day || '—'}</td>
                            <td class="py-3 px-4 text-gray-300">${a.timeSlot || '—'}</td>
                            <td class="py-3 px-4 text-right font-bold text-purple-300">${a.weeklyHours || '—'}</td>
                        </tr>`).join('')}
                    </tbody>
                    <tfoot>
                        <tr class="border-t border-white/10">
                            <td colspan="4" class="py-3 px-4 text-right text-xs font-black uppercase tracking-wider text-gray-400">Total hebdomadaire</td>
                            <td class="py-3 px-4 text-right font-black text-amber-400">${heuresTotal}h</td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>` : `
        <div class="bg-white/5 border border-white/10 rounded-2xl p-6 text-center">
            <p class="text-gray-400 text-sm">Aucune affectation enregistrée pour cet enseignant.</p>
        </div>`}

        <!-- Inspections -->
        ${ins.length > 0 ? `
        <div class="bg-white/5 border border-white/10 rounded-2xl p-5">
            <h4 class="text-xs font-black uppercase tracking-widest text-emerald-400 mb-4 flex items-center gap-2">
                <span>🔎</span> Historique Inspections (${ins.length})
            </h4>
            <div class="space-y-2">
                ${ins.slice(0, 5).map(i => `
                <div class="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
                    <div>
                        <p class="text-sm font-semibold text-white">${i.subject || i.classe || '—'}</p>
                        <p class="text-xs text-gray-400">${i.date || i.createdAt || '—'}</p>
                    </div>
                    <span class="text-xs font-bold px-3 py-1 rounded-full ${i.result === 'Satisfaisant' || i.result === 'Très bien' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'}">${i.result || i.appreciation || 'Inspecté'}</span>
                </div>`).join('')}
            </div>
        </div>` : ''}`;

        if (window.lucide) lucide.createIcons();
    };

    function _infoRow(icon, label, val) {
        return `<div class="flex items-start gap-3">
            <span class="text-lg shrink-0 mt-0.5">${icon}</span>
            <div class="min-w-0">
                <p class="text-[11px] text-gray-400 font-semibold uppercase tracking-wider">${label}</p>
                <p class="text-sm text-white font-semibold break-all">${val}</p>
            </div>
        </div>`;
    }

    // ==========================================
    // RENDER: BIBLIOTHÈQUE VIRTUELLE
    // ==========================================
    function renderBibliotheque() {
        window.renderBibliotheque = renderBibliotheque;
        if (!window._adminViews) window._adminViews = {};
        window._adminViews['bibliotheque'] = renderBibliotheque;
        window._adminBiblioView = renderBibliotheque;

        const targetContainer = document.getElementById('main-content') || ui.content;
        if (!targetContainer) return;

        // Synchronisation en arrière-plan avec l'API
        if (!window._adminBiblioSyncStarted) {
            window._adminBiblioSyncStarted = true;
            fetch('/api/bibliotheque').then(r => r.json()).then(remoteDocs => {
                if (Array.isArray(remoteDocs) && remoteDocs.length > 0) {
                    localStorage.setItem('hr_bibliotheque_db', JSON.stringify(remoteDocs));
                    renderBibliotheque();
                }
            }).catch(err => console.warn("Sync biblio remote:", err));
        }

        // Safe DB Initialization
        let docs = [];
        try {
            if (!localStorage.getItem('hr_bibliotheque_db')) {
                localStorage.setItem('hr_bibliotheque_db', JSON.stringify([
                    { id: 'doc_1', titre: 'Manuel de Mathématiques - 4ème', auteur: 'Ministère EPST', categorie: 'Manuels Scolaires', matiere: 'Mathématiques', url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf', permissions: 'Tout le monde', date: new Date().toISOString() },
                    { id: 'doc_2', titre: 'Guide Pédagogique Enseignant', auteur: 'Direction', categorie: 'Guides Pédagogiques', matiere: 'Pédagogie', url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf', permissions: 'Enseignants', date: new Date().toISOString() }
                ]));
            }
            docs = JSON.parse(localStorage.getItem('hr_bibliotheque_db')) || [];
            if (!Array.isArray(docs)) docs = [];
        } catch(e) {
            console.error("Erreur lecture hr_bibliotheque_db:", e);
            docs = [];
        }

        let html = `
            <div class="mb-6 flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                <div>
                    <h2 class="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
                        <i data-lucide="library" class="w-8 h-8 text-indigo-400"></i>
                        Bibliothèque Virtuelle
                    </h2>
                    <p class="text-gray-400 text-sm mt-1">Publiez des manuels et documents avec ciblage précis (Tout le monde, Enseignants, Direction, Élèves & Parents) en mode lecture sécurisée.</p>
                </div>
                <button id="btn-add-doc" class="flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-bold rounded-xl transition shadow-lg shadow-indigo-500/25 cursor-pointer">
                    <i data-lucide="upload-cloud" class="w-5 h-5"></i> Exporter / Publier un document
                </button>
            </div>

            <!-- KPI Cards -->
            <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <div class="glass-panel p-5 rounded-2xl border border-white/10">
                    <div class="flex items-center gap-3 mb-2">
                        <div class="w-10 h-10 rounded-lg bg-indigo-500/20 flex items-center justify-center"><i data-lucide="book" class="w-5 h-5 text-indigo-400"></i></div>
                        <h3 class="text-gray-400 text-xs font-bold uppercase">Total Catalogue</h3>
                    </div>
                    <p class="text-3xl font-black text-white">${docs.length}</p>
                </div>
                <div class="glass-panel p-5 rounded-2xl border border-white/10">
                    <div class="flex items-center gap-3 mb-2">
                        <div class="w-10 h-10 rounded-lg bg-emerald-500/20 flex items-center justify-center"><i data-lucide="users" class="w-5 h-5 text-emerald-400"></i></div>
                        <h3 class="text-gray-400 text-xs font-bold uppercase">Public / Tous</h3>
                    </div>
                    <p class="text-3xl font-black text-white">${docs.filter(d => (d.permissions || '').toLowerCase().includes('tout le monde')).length}</p>
                </div>
                <div class="glass-panel p-5 rounded-2xl border border-white/10">
                    <div class="flex items-center gap-3 mb-2">
                        <div class="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center"><i data-lucide="graduation-cap" class="w-5 h-5 text-amber-400"></i></div>
                        <h3 class="text-gray-400 text-xs font-bold uppercase">Enseignants</h3>
                    </div>
                    <p class="text-3xl font-black text-white">${docs.filter(d => (d.permissions || '').toLowerCase().includes('enseignant')).length}</p>
                </div>
                <div class="glass-panel p-5 rounded-2xl border border-white/10">
                    <div class="flex items-center gap-3 mb-2">
                        <div class="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center"><i data-lucide="shield-check" class="w-5 h-5 text-blue-400"></i></div>
                        <h3 class="text-gray-400 text-xs font-bold uppercase">Direction & Parents</h3>
                    </div>
                    <p class="text-3xl font-black text-white">${docs.filter(d => (d.permissions || '').toLowerCase().includes('direction') || (d.permissions || '').toLowerCase().includes('parent')).length}</p>
                </div>
            </div>

            <!-- Table -->
            <div class="glass-panel p-6 rounded-3xl border border-white/10 relative overflow-hidden">
                <div class="flex justify-between items-center mb-6">
                    <h3 class="font-black text-lg flex items-center gap-2 text-white">
                        <i data-lucide="list" class="w-5 h-5 text-indigo-400"></i> Catalogue des Documents Publiés
                    </h3>
                    <span class="text-xs text-gray-400">Protection anti-téléchargement & lecture PDF intégrée</span>
                </div>
                
                <div class="overflow-x-auto">
                    <table class="w-full text-left text-sm whitespace-nowrap">
                        <thead>
                            <tr class="text-gray-400 border-b border-white/10 uppercase tracking-wider text-[10px]">
                                <th class="pb-3 font-semibold">Titre du Document</th>
                                <th class="pb-3 font-semibold">Auteur</th>
                                <th class="pb-3 font-semibold">Discipline / Catégorie</th>
                                <th class="pb-3 font-semibold">Qui peut voir (Permissions)</th>
                                <th class="pb-3 font-semibold text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-white/5">
                            ${docs.map(d => {
                                const perms = d.permissions || 'Tout le monde';
                                let badgeColor = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
                                if (perms.includes('Enseignants') && !perms.includes('Tout')) badgeColor = 'bg-amber-500/10 text-amber-400 border-amber-500/30';
                                if (perms.includes('Direction')) badgeColor = 'bg-purple-500/10 text-purple-400 border-purple-500/30';
                                if (perms.includes('Parents') || perms.includes('Élèves')) badgeColor = 'bg-blue-500/10 text-blue-400 border-blue-500/30';

                                return `
                                <tr class="hover:bg-white/5 transition group">
                                    <td class="py-4">
                                        <div class="flex items-center gap-3">
                                            <div class="w-9 h-11 bg-indigo-500/10 rounded-lg flex items-center justify-center border border-indigo-500/20 text-indigo-400">
                                                <i data-lucide="file-text" class="w-5 h-5"></i>
                                            </div>
                                            <div>
                                                <p class="font-bold text-white text-sm">${d.titre}</p>
                                                <p class="text-[10px] text-gray-400 font-mono">${d.id}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td class="py-4 text-gray-300 font-medium">${d.auteur || 'Direction'}</td>
                                    <td class="py-4">
                                        <div>
                                            <span class="px-2.5 py-1 bg-white/5 rounded-lg text-xs font-semibold text-gray-300">${d.categorie || 'Général'}</span>
                                            <span class="text-xs text-gray-400 ml-1 font-mono">${d.matiere || ''}</span>
                                        </div>
                                    </td>
                                    <td class="py-4">
                                        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${badgeColor}">
                                            <i data-lucide="eye" class="w-3.5 h-3.5"></i>
                                            ${perms}
                                        </span>
                                    </td>
                                    <td class="py-4 text-right">
                                        <div class="flex items-center justify-end gap-2">
                                            <a href="/lecteur.html?id=${d.id}" target="_blank" class="px-3 py-1.5 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5" title="Consulter en mode sécurisé">
                                                <i data-lucide="book-open" class="w-4 h-4"></i> Lire
                                            </a>
                                            <button onclick="window.deleteDoc('${d.id}')" class="p-2 bg-red-500/10 hover:bg-red-500/25 text-red-400 rounded-xl transition cursor-pointer" title="Supprimer le document">
                                                <i data-lucide="trash-2" class="w-4 h-4"></i>
                                            </button>
                                        </div>
                                    </td>
                                </tr>`;
                            }).join('')}
                            ${docs.length === 0 ? `<tr><td colspan="5" class="py-12 text-center text-gray-500 font-medium">Aucun document dans la bibliothèque. Cliquez sur "Exporter / Publier un document" ci-dessus.</td></tr>` : ''}
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- MODAL: AJOUTER / EXPORTER UN DOCUMENT -->
            <div id="modal-upload-doc" class="fixed inset-0 z-50 bg-black/80 backdrop-blur-md hidden flex items-center justify-center p-4">
                <div class="glass-panel w-full max-w-2xl p-6 md:p-8 rounded-3xl border border-white/20 shadow-2xl relative max-h-[90vh] overflow-y-auto">
                    <div class="flex justify-between items-center mb-6 pb-4 border-b border-white/10">
                        <div class="flex items-center gap-3">
                            <div class="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center text-indigo-400">
                                <i data-lucide="file-plus" class="w-5 h-5"></i>
                            </div>
                            <div>
                                <h3 class="text-xl font-black text-white">Nouveau Document Virtuel</h3>
                                <p class="text-xs text-gray-400">Importez le fichier PDF et sélectionnez les profils autorisés à le consulter.</p>
                            </div>
                        </div>
                        <button id="btn-close-modal" class="p-2 text-gray-400 hover:text-white rounded-xl hover:bg-white/10 transition cursor-pointer">
                            <i data-lucide="x" class="w-5 h-5"></i>
                        </button>
                    </div>

                    <form id="form-upload-doc" class="space-y-5 text-sm">
                        <!-- 1. Fichier PDF -->
                        <div>
                            <label class="block text-xs font-bold uppercase text-gray-300 mb-2 flex items-center gap-2">
                                <i data-lucide="file-up" class="w-4 h-4 text-indigo-400"></i> Fichier PDF du Document *
                            </label>
                            <div class="border-2 border-dashed border-indigo-500/30 hover:border-indigo-500/60 rounded-2xl p-4 text-center transition bg-indigo-500/5 cursor-pointer" onclick="document.getElementById('input-doc-file').click()">
                                <input type="file" id="input-doc-file" accept="application/pdf" class="hidden">
                                <i data-lucide="upload" class="w-8 h-8 text-indigo-400 mx-auto mb-2"></i>
                                <p id="file-chosen-text" class="text-sm font-bold text-white">Cliquez pour choisir un fichier PDF depuis votre appareil</p>
                                <p class="text-[11px] text-gray-400 mt-1">Format accepté : .pdf (Le document sera sécurisé contre le téléchargement)</p>
                            </div>
                            <div class="mt-2 text-center text-xs text-gray-500 font-medium">--- OU collez une URL directe ---</div>
                            <input type="url" id="input-doc-url" placeholder="https://mon-serveur.com/document.pdf (Optionnel si vous choisissez un fichier)" class="mt-1 w-full bg-slate-900/80 border border-white/10 rounded-xl p-3 text-white text-xs placeholder-gray-500 outline-none focus:border-indigo-500">
                        </div>

                        <!-- 2. Titre -->
                        <div>
                            <label class="block text-xs font-bold uppercase text-gray-300 mb-1">Titre du Document *</label>
                            <input type="text" id="input-doc-titre" required placeholder="Ex: Manuel de Sciences & Biologie 4ème Humanités" class="w-full bg-slate-900/80 border border-white/10 rounded-xl p-3 text-white font-semibold placeholder-gray-500 outline-none focus:border-indigo-500">
                        </div>

                        <!-- 3. Auteur & Matière & Catégorie -->
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <label class="block text-xs font-bold uppercase text-gray-300 mb-1">Auteur / Source</label>
                                <input type="text" id="input-doc-auteur" value="Direction Générale" placeholder="Ex: EPST / Direction" class="w-full bg-slate-900/80 border border-white/10 rounded-xl p-2.5 text-white outline-none focus:border-indigo-500">
                            </div>
                            <div>
                                <label class="block text-xs font-bold uppercase text-gray-300 mb-1">Matière / Discipline</label>
                                <input type="text" id="input-doc-matiere" placeholder="Ex: Mathématiques, Français..." class="w-full bg-slate-900/80 border border-white/10 rounded-xl p-2.5 text-white outline-none focus:border-indigo-500">
                            </div>
                            <div>
                                <label class="block text-xs font-bold uppercase text-gray-300 mb-1">Catégorie</label>
                                <select id="input-doc-categorie" class="w-full bg-slate-900 border border-white/10 rounded-xl p-2.5 text-white outline-none focus:border-indigo-500">
                                    <option value="Manuels Scolaires">Manuels Scolaires</option>
                                    <option value="Guides Pédagogiques">Guides Pédagogiques</option>
                                    <option value="Devoirs & Exercices">Devoirs & Exercices</option>
                                    <option value="Règlements & Textes">Règlements & Textes</option>
                                    <option value="Culture & Divers">Culture & Divers</option>
                                </select>
                            </div>
                        </div>

                        <!-- 4. CASES À COCHER (EMBOX) : QUI PEUT VOIR LE DOCUMENT -->
                        <div class="p-4 bg-white/5 rounded-2xl border border-white/10">
                            <label class="block text-xs font-bold uppercase text-amber-400 mb-3 flex items-center gap-2">
                                <i data-lucide="check-square" class="w-4 h-4"></i> Choisissez qui a le droit de voir ce document *
                            </label>
                            
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <label class="flex items-center gap-3 p-3 bg-slate-900/80 rounded-xl border border-white/10 hover:border-indigo-500/50 cursor-pointer transition">
                                    <input type="checkbox" id="perm-tous" checked class="w-4 h-4 rounded text-indigo-600 accent-indigo-500">
                                    <div>
                                        <p class="font-bold text-white text-xs">🌍 Tout le monde (Public)</p>
                                        <p class="text-[10px] text-gray-400">Accessible à tous les comptes</p>
                                    </div>
                                </label>

                                <label class="flex items-center gap-3 p-3 bg-slate-900/80 rounded-xl border border-white/10 hover:border-indigo-500/50 cursor-pointer transition">
                                    <input type="checkbox" id="perm-enseignants" checked class="w-4 h-4 rounded text-indigo-600 accent-indigo-500">
                                    <div>
                                        <p class="font-bold text-white text-xs">👨‍🏫 Enseignants</p>
                                        <p class="text-[10px] text-gray-400">Visible dans l'Espace Enseignant</p>
                                    </div>
                                </label>

                                <label class="flex items-center gap-3 p-3 bg-slate-900/80 rounded-xl border border-white/10 hover:border-indigo-500/50 cursor-pointer transition">
                                    <input type="checkbox" id="perm-direction" checked class="w-4 h-4 rounded text-indigo-600 accent-indigo-500">
                                    <div>
                                        <p class="font-bold text-white text-xs">🏛️ Direction & Préfets</p>
                                        <p class="text-[10px] text-gray-400">Visible dans l'Espace Direction</p>
                                    </div>
                                </label>

                                <label class="flex items-center gap-3 p-3 bg-slate-900/80 rounded-xl border border-white/10 hover:border-indigo-500/50 cursor-pointer transition">
                                    <input type="checkbox" id="perm-parents" checked class="w-4 h-4 rounded text-indigo-600 accent-indigo-500">
                                    <div>
                                        <p class="font-bold text-white text-xs">👨‍👩‍👧 Élèves & Parents</p>
                                        <p class="text-[10px] text-gray-400">Visible dans l'Espace Parents</p>
                                    </div>
                                </label>
                            </div>
                        </div>

                        <!-- Boutons d'action -->
                        <div class="pt-2 flex gap-3">
                            <button type="button" id="btn-cancel-modal" class="flex-1 py-3 border border-white/10 rounded-xl text-gray-300 hover:bg-white/5 font-bold transition cursor-pointer">
                                Annuler
                            </button>
                            <button type="submit" id="btn-submit-doc" class="flex-1 py-3 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-black rounded-xl shadow-lg shadow-indigo-500/30 transition flex items-center justify-center gap-2 cursor-pointer">
                                <i data-lucide="send" class="w-4 h-4"></i> Publier et Envoyer
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        targetContainer.innerHTML = html;
        if (window.lucide) lucide.createIcons();

        // Éléments du Modal
        const modal = document.getElementById('modal-upload-doc');
        const btnAdd = document.getElementById('btn-add-doc');
        const btnClose = document.getElementById('btn-close-modal');
        const btnCancel = document.getElementById('btn-cancel-modal');
        const fileInput = document.getElementById('input-doc-file');
        const fileChosenText = document.getElementById('file-chosen-text');
        const formUpload = document.getElementById('form-upload-doc');

        let selectedFileDataUrl = null;

        if (btnAdd && modal) {
            btnAdd.onclick = () => {
                modal.classList.remove('hidden');
                if (window.lucide) lucide.createIcons();
            };
        }

        const closeModalFunc = () => {
            if (modal) modal.classList.add('hidden');
            selectedFileDataUrl = null;
            if (fileChosenText) fileChosenText.innerHTML = "Cliquez pour choisir un fichier PDF depuis votre appareil";
            if (formUpload) formUpload.reset();
        };

        if (btnClose) btnClose.onclick = closeModalFunc;
        if (btnCancel) btnCancel.onclick = closeModalFunc;

        // Gestion de la sélection du fichier PDF
        if (fileInput) {
            fileInput.onchange = (e) => {
                const file = e.target.files[0];
                if (file) {
                    if (file.type !== 'application/pdf' && !file.name.endsWith('.pdf')) {
                        alert("Veuillez sélectionner un fichier au format PDF uniquement.");
                        fileInput.value = '';
                        return;
                    }
                    const sizeMo = (file.size / (1024 * 1024)).toFixed(2);
                    fileChosenText.innerHTML = `✅ <span class="text-emerald-400 font-bold">${file.name}</span> (${sizeMo} Mo sélectionné)`;
                    
                    // Lecture en DataURL (base64)
                    const reader = new FileReader();
                    reader.onload = (re) => {
                        selectedFileDataUrl = re.target.result;
                    };
                    reader.readAsDataURL(file);

                    // Pré-remplir le titre si vide
                    const titreInput = document.getElementById('input-doc-titre');
                    if (titreInput && !titreInput.value) {
                        titreInput.value = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");
                    }
                }
            };
        }

        // Soumission du formulaire
        if (formUpload) {
            formUpload.onsubmit = async (e) => {
                e.preventDefault();
                const titre = document.getElementById('input-doc-titre').value.trim();
                const auteur = document.getElementById('input-doc-auteur').value.trim() || 'Direction';
                const matiere = document.getElementById('input-doc-matiere').value.trim() || 'Général';
                const categorie = document.getElementById('input-doc-categorie').value;
                const urlDirect = document.getElementById('input-doc-url').value.trim();

                const finalUrl = selectedFileDataUrl || urlDirect;

                if (!finalUrl) {
                    alert("Veuillez sélectionner un fichier PDF depuis votre appareil ou entrer une URL directe.");
                    return;
                }

                // Calcul des permissions (Cases à cocher embox)
                const permTous = document.getElementById('perm-tous').checked;
                const permEns = document.getElementById('perm-enseignants').checked;
                const permDir = document.getElementById('perm-direction').checked;
                const permPar = document.getElementById('perm-parents').checked;

                let perms = [];
                if (permTous) {
                    perms.push('Tout le monde');
                } else {
                    if (permEns) perms.push('Enseignants');
                    if (permDir) perms.push('Direction');
                    if (permPar) perms.push('Élèves & Parents');
                }
                if (perms.length === 0) perms.push('Tout le monde');
                const permsStr = perms.join(', ');

                const newDoc = {
                    id: 'doc_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
                    titre: titre,
                    auteur: auteur,
                    categorie: categorie,
                    matiere: matiere,
                    url: finalUrl,
                    permissions: permsStr,
                    date: new Date().toISOString()
                };

                const submitBtn = document.getElementById('btn-submit-doc');
                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.innerHTML = "Envoi et publication en cours...";
                }

                // Sauvegarde locale instantanée
                try {
                    const currentDocs = JSON.parse(localStorage.getItem('hr_bibliotheque_db')) || [];
                    currentDocs.unshift(newDoc);
                    localStorage.setItem('hr_bibliotheque_db', JSON.stringify(currentDocs));
                } catch(lsErr) {
                    console.error("Erreur sauvegarde locale:", lsErr);
                }

                // Sauvegarde distante dans PostgreSQL via /api/bibliotheque
                try {
                    await fetch('/api/bibliotheque', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(newDoc)
                    });
                } catch(apiErr) {
                    console.warn("Info API save:", apiErr);
                }

                closeModalFunc();
                renderBibliotheque();
                alert(`✅ Document "${titre}" publié avec succès !\nVisible par : ${permsStr}`);
            };
        }
    };
    
    window.deleteDoc = async function(id) {
        if (confirm("Confirmez-vous la suppression de ce document du catalogue ?")) {
            let docs = JSON.parse(localStorage.getItem('hr_bibliotheque_db')) || [];
            docs = docs.filter(d => d.id !== id);
            localStorage.setItem('hr_bibliotheque_db', JSON.stringify(docs));

            // Tentative de suppression distante
            try {
                await fetch(`/api/bibliotheque?id=${id}`, { method: 'DELETE' });
            } catch(e) {}

            renderBibliotheque();
        }
    };

})(); // fin du module