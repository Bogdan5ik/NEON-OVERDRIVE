const SETTINGS_KEY = 'neon_overdrive_settings_v2';
        const CAREER_KEY = 'neon_overdrive_career_v3';
        const META_KEY = 'neon_overdrive_meta_v1';
        const MEDALS_KEY = 'neon_overdrive_medals_v1';

        // Оптимизации производительности работают постоянно.
        const LOW_PERF_OPTIMIZATIONS = true;

        let userSettings = {
            sfxVolume: 1.0,       // 0.0 - 1.0
            shakeMultiplier: 1.0, // 0.0 - 1.5
            autoFire: false,
            showDamage: true,
            lowPerfMode: false
        };

        let careerStats = {
            bestScore: parseInt(localStorage.getItem('neon_overdrive_best') || '0', 10),
            maxWave: 1,
            totalKills: 0,
            totalRuns: 0,
            cores: 0
        };

        // Мета-прогрессия: постоянные улучшения за кибер-ядра
        let metaProgress = {
            cores: 0,
            unlocks: {
                hull_boost: 0,    // +8 HP за уровень (макс 5)
                xp_boost: 0,      // +6% XP за уровень (макс 5)
                crit_edge: 0      // +2% крита за уровень (макс 5)
            }
        };

        // Локальные медали / цели
        let medals = {
            wave8: false,
            wave12: false,
            score25k: false,
            score75k: false,
            boss3: false,
            noDamageWave5: false,
            synergyFirst: false
        };

        try {
            const savedSettings = JSON.parse(localStorage.getItem(SETTINGS_KEY));
            if (savedSettings) Object.assign(userSettings, savedSettings);
            const savedCareer = JSON.parse(localStorage.getItem(CAREER_KEY));
            if (savedCareer) Object.assign(careerStats, savedCareer);
            const savedMeta = JSON.parse(localStorage.getItem(META_KEY));
            if (savedMeta) {
                if (typeof savedMeta.cores === 'number') metaProgress.cores = savedMeta.cores;
                if (savedMeta.unlocks) Object.assign(metaProgress.unlocks, savedMeta.unlocks);
            }
            const savedMedals = JSON.parse(localStorage.getItem(MEDALS_KEY));
            if (savedMedals) Object.assign(medals, savedMedals);
        } catch (e) {}

        function saveSettings() {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(userSettings));
        }

        function saveCareer() {
            localStorage.setItem(CAREER_KEY, JSON.stringify(careerStats));
            localStorage.setItem('neon_overdrive_best', careerStats.bestScore.toString());
        }

        function saveMeta() {
            localStorage.setItem(META_KEY, JSON.stringify(metaProgress));
        }

        function saveMedals() {
            localStorage.setItem(MEDALS_KEY, JSON.stringify(medals));
        }

        function awardMedal(id) {
            if (medals[id]) return false;
            medals[id] = true;
            saveMedals();
            return true;
        }

        function getMetaHullBonus() {
            return (metaProgress.unlocks.hull_boost || 0) * 8;
        }
        function getMetaXpMult() {
            return 1 + (metaProgress.unlocks.xp_boost || 0) * 0.06;
        }
        function getMetaCritBonus() {
            return (metaProgress.unlocks.crit_edge || 0) * 0.02;
        }

        function applyPerfModeClass() {
            document.body.classList.toggle('low-perf', !!userSettings.lowPerfMode);
        }

        // --- ОПРЕДЕЛЕНИЕ МОБИЛЬНОГО / СЕНСОРНОГО УСТРОЙСТВА ---
        let isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.matchMedia('(pointer: coarse)').matches;
        function updateTouchClass() {
            const prevTouch = isTouchDevice;
            if (('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.matchMedia('(pointer: coarse)').matches) {
                isTouchDevice = true;
            }
            document.body.classList.toggle('touch-device', isTouchDevice);
            if (prevTouch !== isTouchDevice && typeof resizeCanvas === 'function') {
                resizeCanvas();
            }
        }
        updateTouchClass();
        window.addEventListener('touchstart', () => {
            if (!isTouchDevice) {
                isTouchDevice = true;
                updateTouchClass();
            }
            if (typeof requestMobileFullscreen === 'function') {
                requestMobileFullscreen();
            }
        }, { passive: true, once: true });

        // --- 2. СИНТЕЗАТОР ЗВУКОВ (WEB AUDIO API) ---
        class SoundEngine {
            constructor() {
                this.ctx = null;
                this.muted = false;
                this.masterGain = null;
            }

            init() {
                if (!this.ctx) {
                    const AudioCtx = window.AudioContext || window.webkitAudioContext;
                    this.ctx = new AudioCtx();
                    this.masterGain = this.ctx.createGain();
                    this.updateVolume();
                    this.masterGain.connect(this.ctx.destination);
                }
                if (this.ctx.state === 'suspended') {
                    this.ctx.resume();
                }
            }

            updateVolume() {
                if (this.masterGain) {
                    this.masterGain.gain.value = this.muted ? 0 : (0.28 * userSettings.sfxVolume);
                }
            }

            toggleMute() {
                this.muted = !this.muted;
                this.updateVolume();
                return this.muted;
            }

            playShoot(pitchMod = 1) {
                if (this.muted || !this.ctx || userSettings.sfxVolume <= 0) return;
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                const startFreq = (520 + Math.random() * 90) * pitchMod;
                osc.frequency.setValueAtTime(startFreq, now);
                osc.frequency.exponentialRampToValueAtTime(110, now + 0.09);
                gain.gain.setValueAtTime(0.28, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.start(now);
                osc.stop(now + 0.095);
            }

            playEnemyShoot() {
                if (this.muted || !this.ctx || userSettings.sfxVolume <= 0) return;
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(280, now);
                osc.frequency.exponentialRampToValueAtTime(80, now + 0.14);
                gain.gain.setValueAtTime(0.2, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.start(now);
                osc.stop(now + 0.15);
            }

            playHit(isCrit = false) {
                if (this.muted || !this.ctx || userSettings.sfxVolume <= 0) return;
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = isCrit ? 'square' : 'sine';
                osc.frequency.setValueAtTime(isCrit ? 880 : 320, now);
                osc.frequency.exponentialRampToValueAtTime(90, now + 0.06);
                gain.gain.setValueAtTime(0.22, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.start(now);
                osc.stop(now + 0.065);
            }

            playExplosion(size = 1) {
                if (this.muted || !this.ctx || userSettings.sfxVolume <= 0) return;
                const now = this.ctx.currentTime;
                const duration = Math.min(0.45, 0.18 + size * 0.12);

                const osc = this.ctx.createOscillator();
                const oscGain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(140, now);
                osc.frequency.exponentialRampToValueAtTime(28, now + duration);
                oscGain.gain.setValueAtTime(0.45, now);
                oscGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
                osc.connect(oscGain);
                oscGain.connect(this.masterGain);
                osc.start(now);
                osc.stop(now + duration);

                const bufferSize = this.ctx.sampleRate * duration;
                const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
                const data = buffer.getChannelData(0);
                for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

                const noise = this.ctx.createBufferSource();
                noise.buffer = buffer;
                const filter = this.ctx.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(1200, now);
                filter.frequency.exponentialRampToValueAtTime(180, now + duration);

                const noiseGain = this.ctx.createGain();
                noiseGain.gain.setValueAtTime(0.35, now);
                noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

                noise.connect(filter);
                filter.connect(noiseGain);
                noiseGain.connect(this.masterGain);
                noise.start(now);
            }

            playDash() {
                if (this.muted || !this.ctx || userSettings.sfxVolume <= 0) return;
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(220, now);
                osc.frequency.exponentialRampToValueAtTime(920, now + 0.16);
                gain.gain.setValueAtTime(0.32, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.start(now);
                osc.stop(now + 0.19);
            }

            playPickup(combo = 1) {
                if (this.muted || !this.ctx || userSettings.sfxVolume <= 0) return;
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const baseFreq = Math.min(1400, 580 + combo * 18);
                osc.type = 'sine';
                osc.frequency.setValueAtTime(baseFreq, now);
                osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, now + 0.08);
                gain.gain.setValueAtTime(0.18, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.start(now);
                osc.stop(now + 0.085);
            }

            playLevelUp() {
                if (this.muted || !this.ctx || userSettings.sfxVolume <= 0) return;
                const notes = [440, 554.37, 659.25, 880];
                notes.forEach((freq, idx) => {
                    const now = this.ctx.currentTime + idx * 0.065;
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(freq, now);
                    gain.gain.setValueAtTime(0.28, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
                    osc.connect(gain);
                    gain.connect(this.masterGain);
                    osc.start(now);
                    osc.stop(now + 0.26);
                });
            }

            playPlayerHurt() {
                if (this.muted || !this.ctx || userSettings.sfxVolume <= 0) return;
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(160, now);
                osc.frequency.linearRampToValueAtTime(55, now + 0.24);
                gain.gain.setValueAtTime(0.45, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.start(now);
                osc.stop(now + 0.26);
            }
        }

        const sound = new SoundEngine();

        // --- 3. КЛАССЫ КОРАБЛЕЙ (3 ПРЕСЕТА) ---
        const SHIP_CLASSES = [
            {
                id: 'striker',
                name: 'ШТУРМОВИК',
                tag: 'БАЛАНС',
                color: '#00f3ff',
                desc: 'Универсальный перехватчик с отличной скорострельностью и стабильной броней.',
                stats: { hp: 100, speed: 335, fireRate: 5.8, damage: 24, dashCooldown: 1.55, critChance: 0.15 },
                bars: { hp: 65, spd: 70, dmg: 65 }
            },
            {
                id: 'phantom',
                name: 'ФАНТОМ',
                tag: 'СКОРОСТЬ',
                color: '#b829ff',
                desc: 'Сверхлегкий корпус, мгновенный фазовый рывок и повышенный шанс крита.',
                stats: { hp: 75, speed: 410, fireRate: 6.8, damage: 20, dashCooldown: 1.05, critChance: 0.28 },
                bars: { hp: 40, spd: 98, dmg: 60 }
            },
            {
                id: 'juggernaut',
                name: 'ДЖАГГЕРНАУТ',
                tag: 'ТАНК',
                color: '#ff8800',
                desc: 'Тяжелый дредноут с усиленной броней и разрушительными плазменными зарядами.',
                stats: { hp: 155, speed: 275, fireRate: 4.4, damage: 38, dashCooldown: 2.0, critChance: 0.12 },
                bars: { hp: 98, spd: 45, dmg: 95 }
            }
        ];

        let selectedShipId = 'striker';

        // --- 4. БАЗА ДАННЫХ УЛУЧШЕНИЙ И ВРАГОВ ---
        const UPGRADES_POOL = [
            {
                id: 'multishot',
                name: 'РАСЩЕПИТЕЛЬ ПУЧКА',
                rarity: 'rare',
                rarityLabel: 'РЕДКИЙ МОДУЛЬ',
                icon: '🔱',
                desc: '+1 дополнительный плазменный снаряд при каждом выстреле.',
                apply: (p) => { p.projectiles += 1; }
            },
            {
                id: 'firerate',
                name: 'РАЗГОН ТАКТОВОЙ ЧАСТОТЫ',
                rarity: 'common',
                rarityLabel: 'БАЗОВЫЙ МОДУЛЬ',
                icon: '⚡',
                desc: '+22% к скорострельности основного орудия.',
                apply: (p) => { p.fireRate *= 1.22; }
            },
            {
                id: 'damage',
                name: 'ПЛАЗМЕННЫЙ ПЕРЕГРЕВ',
                rarity: 'common',
                rarityLabel: 'БАЗОВЫЙ МОДУЛЬ',
                icon: '🔥',
                desc: '+28% к урону всех снарядов и увеличению их калибра.',
                apply: (p) => { p.damage *= 1.28; p.bulletRadius += 0.8; }
            },
            {
                id: 'ricochet',
                name: 'КИНЕТИЧЕСКИЙ РИКОШЕТ',
                rarity: 'rare',
                rarityLabel: 'РЕДКИЙ МОДУЛЬ',
                icon: '💠',
                desc: 'Пули отскакивают от стен арены еще +1 раз, сохраняя урон.',
                apply: (p) => { p.bounces += 1; }
            },
            {
                id: 'pierce',
                name: 'РЕЛЬСОТРОННЫЙ ПРОБОЙ',
                rarity: 'rare',
                rarityLabel: 'РЕДКИЙ МОДУЛЬ',
                icon: '☄️',
                desc: 'Снаряды прошивают насквозь на +1 цель больше.',
                apply: (p) => { p.pierce += 1; }
            },
            {
                id: 'chain',
                name: 'ДУГОВОЙ РАЗРЯДНИК',
                rarity: 'legendary',
                rarityLabel: 'ЛЕГЕНДАРНЫЙ',
                icon: '🌩️',
                desc: 'Попадания бьют цепной молнией по ближайшим врагам (+урон дуги).',
                apply: (p) => { p.chainLightning += 1; }
            },
            {
                id: 'drones',
                name: 'ОРБИТАЛЬНЫЙ СТРАЖ',
                rarity: 'legendary',
                rarityLabel: 'ЛЕГЕНДАРНЫЙ',
                icon: '🛸',
                desc: 'Добавляет боевой дрон, вращающийся вокруг вас и сжигающий врагов.',
                apply: (p) => { p.drones += 1; }
            },
            {
                id: 'vampirism',
                name: 'НАНО-СИФОН',
                rarity: 'rare',
                rarityLabel: 'РЕДКИЙ МОДУЛЬ',
                icon: '🩸',
                desc: 'Уничтожение врагов с шансом +14% восстанавливает целостность корпуса.',
                apply: (p) => { p.vampChance += 0.14; }
            },
            {
                id: 'dash_nova',
                name: 'ИМПУЛЬС РЫВКА',
                rarity: 'rare',
                rarityLabel: 'РЕДКИЙ МОДУЛЬ',
                icon: '💥',
                desc: 'Фазовый рывок перезаряжается на 25% быстрее и выпускает шоковую волну.',
                apply: (p) => { p.dashCooldown *= 0.75; p.dashNova = true; }
            },
            {
                id: 'vitality',
                name: 'ТИТАНОВЫЙ КАРКАС',
                rarity: 'common',
                rarityLabel: 'БАЗОВЫЙ МОДУЛЬ',
                icon: '🛡️',
                desc: '+35 к максимальному HP и мгновенный ремонт корпуса на 50%.',
                apply: (p) => {
                    p.maxHp += 35;
                    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.5);
                }
            },
            {
                id: 'magnet_speed',
                name: 'ГРАВИ-МАГНИТ И СЕРВОПРИВОДЫ',
                rarity: 'common',
                rarityLabel: 'БАЗОВЫЙ МОДУЛЬ',
                icon: '🧲',
                desc: '+14% к скорости передвижения и +60% к радиусу притяжения кристаллов.',
                apply: (p) => { p.speed *= 1.14; p.magnetRadius *= 1.6; }
            },
            // --- ПРОКЛЯТЫЕ МОДУЛИ (риск / награда) ---
            {
                id: 'berserk_core',
                name: 'ЯДРО БЕРСЕРКА',
                rarity: 'cursed',
                rarityLabel: 'ПРОКЛЯТЫЙ МОДУЛЬ',
                icon: '☠️',
                desc: '+80% урона и +1 пробой. Рывок недоступен до конца забега.',
                apply: (p) => {
                    p.damage *= 1.8;
                    p.pierce += 1;
                    p.dashLocked = true;
                    p.dashTimer = 999;
                    p.dashCooldown = 99;
                }
            },
            {
                id: 'point_blank',
                name: 'ТОЧЕЧНЫЙ УДАР',
                rarity: 'cursed',
                rarityLabel: 'ПРОКЛЯТЫЙ МОДУЛЬ',
                icon: '💢',
                desc: '×2 урон в упор (≤180). Вампиризм и лечение отключены.',
                apply: (p) => {
                    p.pointBlank = true;
                    p.vampChance = 0;
                    p.noHeal = true;
                }
            },
            {
                id: 'glass_cannon',
                name: 'СТЕКЛЯННАЯ ПУШКА',
                rarity: 'cursed',
                rarityLabel: 'ПРОКЛЯТЫЙ МОДУЛЬ',
                icon: '🩸🔥',
                desc: '+55% скорострельности и +40% урона. Макс. HP −40 и нет регена.',
                apply: (p) => {
                    p.fireRate *= 1.55;
                    p.damage *= 1.4;
                    p.maxHp = Math.max(30, p.maxHp - 40);
                    p.hp = Math.min(p.hp, p.maxHp);
                    p.noHeal = true;
                    p.vampChance = 0;
                }
            }
        ];

        // --- 4B. СИСТЕМА СИНЕРГИИ МОДУЛЕЙ (6 читаемых синергий) ---
        const MODULE_SYNERGIES = [
            {
                id: 'arc_ricochet',
                name: 'ЭЛЕКТРО-РИКОШЕТ',
                icon: '⚡💠',
                color: '#00f3ff',
                reqText: 'Рикошет ур.1 + Дуговой разрядник ур.1',
                desc: 'Отскоки пуль от стен бьют молнией по ближайшему врагу, а дуги наносят +30% урона.',
                check: (mods) => (mods.ricochet || 0) >= 1 && (mods.chain || 0) >= 1
            },
            {
                id: 'shrapnel_nova',
                name: 'ОСКОЛОЧНАЯ ДЕТОНАЦИЯ',
                icon: '🔱🔥',
                color: '#ff8800',
                reqText: 'Расщепитель пучка ур.1 + Плазменный перегрев ур.2',
                desc: 'Попадания с шансом 40% вызывают разрывной импульс по области (55% урона пули).',
                check: (mods) => (mods.multishot || 0) >= 1 && (mods.damage || 0) >= 2
            },
            {
                id: 'crimson_overdrive',
                name: 'КРОВАВАЯ СВЕРХПРОВОДИМОСТЬ',
                icon: '🩸⚡',
                color: '#ff007f',
                reqText: 'Нано-сифон ур.1 + Разгон тактовой частоты ур.2',
                desc: 'Нано-сифон лечит +10 HP и даёт +25% скорострельности на 3 сек при убийстве.',
                check: (mods) => (mods.vampirism || 0) >= 1 && (mods.firerate || 0) >= 2
            },
            {
                id: 'drone_swarm',
                name: 'РОЙ СТРАЖЕЙ',
                icon: '🛸🌩️',
                color: '#00ff88',
                reqText: 'Орбитальный страж ур.2',
                desc: 'Дроны ускоряются и периодически выстреливают плазменными зарядами по врагам.',
                check: (mods) => (mods.drones || 0) >= 2
            },
            {
                id: 'pierce_arc',
                name: 'ПРОБОЙНАЯ ДУГА',
                icon: '☄️🌩️',
                color: '#b829ff',
                reqText: 'Рельсотронный пробой ур.1 + Дуговой разрядник ур.1',
                desc: 'Каждое попадание с пробоем мгновенно бьёт дугой по 2 ближайшим целям (+20% урона).',
                check: (mods) => (mods.pierce || 0) >= 1 && (mods.chain || 0) >= 1
            },
            {
                id: 'dash_siphon',
                name: 'ФАЗОВЫЙ СИФОН',
                icon: '💥🩸',
                color: '#ffe600',
                reqText: 'Импульс рывка ур.1 + Нано-сифон ур.1',
                desc: 'Рывок восстанавливает 12 HP и оставляет усиленную шоковую волну.',
                check: (mods) => (mods.dash_nova || 0) >= 1 && (mods.vampirism || 0) >= 1
            }
        ];

        function getActiveSynergies(p = player) {
            if (!p || !p.installedModules) return [];
            return MODULE_SYNERGIES.filter(syn => syn.check(p.installedModules));
        }

        function refreshSynergies(announceNew = false) {
            if (!player) return [];
            const prevIds = new Set(player.activeSynergies || []);
            const currentList = getActiveSynergies(player);
            player.activeSynergies = currentList.map(s => s.id);

            if (announceNew) {
                currentList.forEach(syn => {
                    if (!prevIds.has(syn.id)) {
                        sound.playLevelUp();
                        spawnShockwave(player.x, player.y, 190, syn.color, 4);
                        spawnFloatingText(player.x, player.y - 36, `СИНЕРГИЯ: ${syn.name}!`, syn.color, 18);
                    }
                });
            }
            return currentList;
        }

        const ENEMY_TYPES = {
            rusher: {
                name: 'Ромб-камикадзе',
                icon: '♦️',
                desc: 'Быстрый дрон-перехватчик, стремящийся протаранить ваш корпус.',
                color: '#ff007f',
                radius: 14,
                hp: 34,
                speed: 235,
                score: 100,
                xp: 14,
                shape: 'diamond'
            },
            shooter: {
                name: 'Стрелок-гексагон',
                icon: '⬡',
                desc: 'Держит среднюю дистанцию и ведет прицельный плазменный огонь.',
                color: '#b829ff',
                radius: 18,
                hp: 65,
                speed: 125,
                score: 180,
                xp: 22,
                shape: 'hexagon'
            },
            splitter: {
                name: 'Делитель-тригон',
                icon: '🔺',
                desc: 'После уничтожения распадается на двух быстрых ромбов-камикадзе.',
                color: '#00ff88',
                radius: 20,
                hp: 85,
                speed: 145,
                score: 210,
                xp: 25,
                shape: 'triangle'
            },
            tank: {
                name: 'Тяжелый бастион',
                icon: '🛑',
                desc: 'Массивная бронированная платформа с огромным запасом прочности.',
                color: '#ff9900',
                radius: 26,
                hp: 190,
                speed: 75,
                score: 320,
                xp: 40,
                shape: 'octagon'
            },
            shielder: {
                name: 'Щитоносец-пентагон',
                icon: '🛡️',
                desc: 'Держит направленный фронтальный щит. Атакуйте с фланга или сзади — щит блокирует снаряды спереди.',
                color: '#38bdf8',
                radius: 22,
                hp: 120,
                speed: 95,
                score: 260,
                xp: 32,
                shape: 'pentagon'
            },
            boss: {
                name: 'КИБЕР-ОВЕРЛОРД',
                icon: '☠️',
                desc: 'Босс сектора (каждые 4 волны). Выпускает круговые веерные залпы.',
                color: '#ff2a2a',
                radius: 44,
                hp: 1400,
                speed: 85,
                score: 2500,
                xp: 220,
                shape: 'boss'
            }
        };

        // --- 5. CANVAS И РАДАР ---
        const canvas = document.getElementById('gameCanvas');
        const ctx = canvas.getContext('2d');
        const radarCanvas = document.getElementById('radarCanvas');
        const radarCtx = radarCanvas.getContext('2d');
        

        let viewWidth = window.innerWidth;
        let viewHeight = window.innerHeight;
        let arenaZoom = 1.0;
        let width = viewWidth;
        let height = viewHeight;
        let dpr = 1;

        function computeArenaZoom(vw, vh) {
            const isMobileScreen = isTouchDevice || vw <= 960 || vh <= 540;
            if (!isMobileScreen) return 1.0;
            // На телефонах отдаляем камеру (~0.64 - 0.75), чтобы арена стала просторнее и враги были видны заранее
            const baseScale = Math.min(vw / 1280, vh / 720);
            return Math.max(0.64, Math.min(0.75, baseScale * 1.15));
        }

        function isFullscreenActive() {
            return !!(document.fullscreenElement || document.webkitFullscreenElement);
        }

        function enterFullscreen(lockLandscape = false) {
            const docEl = document.documentElement;
            if (!isFullscreenActive()) {
                const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
                if (req) {
                    req.call(docEl).catch(() => {});
                }
            }
            if (lockLandscape && screen.orientation && screen.orientation.lock) {
                screen.orientation.lock('landscape').catch(() => {});
            }
            if (isTouchDevice) window.scrollTo(0, 1);
        }

        function exitFullscreenMode() {
            if (isFullscreenActive()) {
                const exitFs = document.exitFullscreen || document.webkitExitFullscreen;
                if (exitFs) exitFs.call(document).catch(() => {});
            }
        }

        function toggleFullscreenMode(lockLandscape = false) {
            if (isFullscreenActive()) {
                exitFullscreenMode();
            } else {
                enterFullscreen(lockLandscape);
            }
            setTimeout(syncFullscreenUI, 150);
        }

        function requestMobileFullscreen() {
            if (!isTouchDevice) return;
            enterFullscreen(true);
        }

        function resizeCanvas() {
            const vv = window.visualViewport;
            const rect = canvas.getBoundingClientRect();
            viewWidth = Math.max(1, Math.round((vv && vv.width) || rect.width || window.innerWidth));
            viewHeight = Math.max(1, Math.round((vv && vv.height) || rect.height || window.innerHeight));
            arenaZoom = computeArenaZoom(viewWidth, viewHeight);
            width = Math.round(viewWidth / arenaZoom);
            height = Math.round(viewHeight / arenaZoom);

            const maxDpr = LOW_PERF_OPTIMIZATIONS ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
            dpr = Math.max(1, maxDpr);
            canvas.width = Math.floor(viewWidth * dpr);
            canvas.height = Math.floor(viewHeight * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            if (isTouchDevice) window.scrollTo(0, 0);
        }
        window.addEventListener('resize', resizeCanvas);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', resizeCanvas);
            window.visualViewport.addEventListener('scroll', () => window.scrollTo(0, 0));
        }
        window.addEventListener('orientationchange', () => {
            setTimeout(() => {
                resizeCanvas();
                window.scrollTo(0, 0);
            }, 120);
        });
        document.addEventListener('touchmove', (e) => {
            if (!e.target.closest('.panel, .codex-grid, .pause-grid, .pause-modules-grid, .current-upgrades-sections')) {
                e.preventDefault();
            }
        }, { passive: false });
        applyPerfModeClass();
        resizeCanvas();

        // --- 6. СОСТОЯНИЕ ИГРЫ ---
        const STATE = {
            MENU: 'MENU',
            PLAYING: 'PLAYING',
            PAUSED: 'PAUSED',
            UPGRADE: 'UPGRADE',
            GAMEOVER: 'GAMEOVER'
        };

        let gameState = STATE.MENU;
        const keys = {};
        const mouse = { x: width / 2, y: height / 2, down: false };

        // Состояние виртуальных джойстиков
        const leftStick = { active: false, touchId: null, dx: 0, dy: 0 };
        const rightStick = { active: false, touchId: null, dx: 0, dy: 0, angle: 0 };

        let shakeTime = 0;
        let shakeIntensity = 0;
        let hitStopTimer = 0;
        let bgGridOffset = 0;
        let globalTime = 0;
        let hudSyncTimer = 0;

        let player = null;
        let bullets = [];
        let enemyBullets = [];
        let enemies = [];
        let demoEnemies = [];
        let particles = [];
        let crystals = [];
        let floatingTexts = [];
        let lightningArcs = [];
        let shockwaves = [];

        // Телеметрия текущего забега
        let score = 0;
        let kills = 0;
        let crystalsCollected = 0;
        let totalDamageDealt = 0;
        let survivalSeconds = 0;
        let wave = 1;
        let waveTimer = 0;
        let enemiesToSpawn = 0;
        let spawnTimer = 0;
        let combo = 1.0;
        let comboTimer = 0;
        const MAX_COMBO_TIME = 3.6;

        // --- 7. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ---
        function rand(min, max) { return Math.random() * (max - min) + min; }
        function dist(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); }

        function formatTime(sec) {
            const m = Math.floor(sec / 60).toString().padStart(2, '0');
            const s = Math.floor(sec % 60).toString().padStart(2, '0');
            return `${m}:${s}`;
        }

        function triggerShake(intensity, duration = 0.18) {
            if (userSettings.shakeMultiplier <= 0) return;
            const scale = LOW_PERF_OPTIMIZATIONS ? 0.5 : 1;
            shakeIntensity = Math.max(shakeIntensity, intensity * userSettings.shakeMultiplier * scale);
            shakeTime = Math.max(shakeTime, duration);
        }

        function triggerHitStop(duration = 0.025) {
            if (LOW_PERF_OPTIMIZATIONS) return;
            hitStopTimer = Math.max(hitStopTimer, duration);
        }

        function spawnFloatingText(x, y, text, color = '#ffffff', size = 16) {
            if (!userSettings.showDamage && !isNaN(parseInt(text))) return;
            const maxTexts = LOW_PERF_OPTIMIZATIONS ? 14 : 36;
            if (floatingTexts.length >= maxTexts) floatingTexts.shift();
            floatingTexts.push({
                x, y, vy: -55, text, color, size, life: 0.75, maxLife: 0.75
            });
        }

        function spawnParticles(x, y, color, count = 14, speedMin = 60, speedMax = 280, size = 3.5) {
            const actualCount = LOW_PERF_OPTIMIZATIONS ? Math.max(2, Math.ceil(count * 0.4)) : count;
            const maxParticles = LOW_PERF_OPTIMIZATIONS ? 60 : 220;
            for (let i = 0; i < actualCount; i++) {
                if (particles.length >= maxParticles) particles.shift();
                const angle = rand(0, Math.PI * 2);
                const speed = rand(speedMin, speedMax);
                particles.push({
                    x, y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    color,
                    size: rand(size * 0.5, size * 1.4),
                    life: rand(0.25, 0.55),
                    maxLife: 0.55,
                    drag: 0.93
                });
            }
        }

        function spawnShockwave(x, y, maxRadius, color, width = 3) {
            const maxWaves = LOW_PERF_OPTIMIZATIONS ? 4 : 14;
            if (shockwaves.length >= maxWaves) shockwaves.shift();
            shockwaves.push({
                x, y, radius: 8, maxRadius, color, width, life: 0.35, maxLife: 0.35
            });
        }

        // --- 8. СОЗДАНИЕ ИГРОКА ПО ВЫБРАННОМУ КЛАССУ ---
        function createPlayer() {
            const preset = SHIP_CLASSES.find(s => s.id === selectedShipId) || SHIP_CLASSES[0];
            const hullBonus = getMetaHullBonus();
            const baseHp = preset.stats.hp + hullBonus;
            return {
                classId: preset.id,
                className: preset.name,
                color: preset.color,
                x: width / 2,
                y: height / 2,
                vx: 0,
                vy: 0,
                radius: 16,
                angle: 0,
                hp: baseHp,
                maxHp: baseHp,
                speed: preset.stats.speed,
                fireRate: preset.stats.fireRate,
                fireCooldown: 0,
                damage: preset.stats.damage,
                critChance: preset.stats.critChance + getMetaCritBonus(),
                critMult: 1.5,
                bulletSpeed: 850,
                bulletRadius: 4.5,
                projectiles: 1,
                bounces: 0,
                pierce: 0,
                chainLightning: 0,
                drones: 0,
                droneAngle: 0,
                vampChance: 0,
                activeSynergies: [],
                overdriveTimer: 0,
                droneShotTimer: 0.9,
                magnetRadius: 130,
                dashCooldown: preset.stats.dashCooldown,
                dashTimer: 0,
                dashActiveTimer: 0,
                dashDirX: 0,
                dashDirY: 0,
                dashNova: false,
                dashLocked: false,
                pointBlank: false,
                noHeal: false,
                invulnTimer: 0,
                level: 1,
                xp: 0,
                xpToNext: 60,
                installedModules: {},
                trail: []
            };
        }

        function performDash() {
            if (!player || gameState !== STATE.PLAYING) return;
            if (player.dashLocked) {
                spawnFloatingText(player.x, player.y - 30, 'РЫВОК ЗАБЛОКИРОВАН', '#ff2a2a', 14);
                return;
            }
            if (player.dashTimer > 0 || player.dashActiveTimer > 0) return;

            let dx = 0, dy = 0;
            if (leftStick.active && (Math.abs(leftStick.dx) > 0.1 || Math.abs(leftStick.dy) > 0.1)) {
                dx = leftStick.dx;
                dy = leftStick.dy;
            } else {
                if (keys['KeyW'] || keys['ArrowUp']) dy -= 1;
                if (keys['KeyS'] || keys['ArrowDown']) dy += 1;
                if (keys['KeyA'] || keys['ArrowLeft']) dx -= 1;
                if (keys['KeyD'] || keys['ArrowRight']) dx += 1;
            }

            if (dx === 0 && dy === 0) {
                dx = Math.cos(player.angle);
                dy = Math.sin(player.angle);
            } else {
                const len = Math.hypot(dx, dy);
                dx /= len;
                dy /= len;
            }

            player.dashDirX = dx;
            player.dashDirY = dy;
            player.dashActiveTimer = 0.16;
            player.dashTimer = player.dashCooldown;
            player.invulnTimer = 0.28;

            sound.playDash();
            triggerShake(6, 0.12);
            spawnParticles(player.x, player.y, player.color, 18, 90, 260, 4);
            spawnShockwave(player.x, player.y, 75, player.color, 2.5);

            const hasDashSiphon = player.activeSynergies && player.activeSynergies.includes('dash_siphon');
            if (hasDashSiphon && !player.noHeal) {
                player.hp = Math.min(player.maxHp, player.hp + 12);
                spawnFloatingText(player.x, player.y - 28, '+12 HP', '#00ff88', 15);
            }

            if (player.dashNova) {
                const novaR = hasDashSiphon ? 210 : 175;
                const novaColor = hasDashSiphon ? '#ffe600' : '#b829ff';
                spawnShockwave(player.x, player.y, novaR, novaColor, hasDashSiphon ? 5 : 4);
                enemies.forEach(e => {
                    if (dist(player.x, player.y, e.x, e.y) <= novaR + e.radius) {
                        damageEnemy(e, player.damage * (hasDashSiphon ? 1.7 : 1.4), novaColor);
                    }
                });
            }
        }

        // --- 9. ВОЛНЫ И ВРАГИ ---
        function startWave(waveNum) {
            wave = waveNum;
            if (wave > careerStats.maxWave) {
                careerStats.maxWave = wave;
                saveCareer();
            }
            document.getElementById('waveBadge').textContent = `ВОЛНА ${wave}`;
            const isBossWave = wave % 4 === 0;
            const bossWarn = document.getElementById('bossWarning');

            if (isBossWave) {
                bossWarn.style.display = 'block';
                spawnEnemy('boss');
                enemiesToSpawn = 4 + Math.floor(wave * 1.2);
            } else {
                bossWarn.style.display = 'none';
                enemiesToSpawn = 6 + Math.floor(wave * 2.6);
            }
            spawnTimer = 0.4;
        }

        function spawnEnemy(forcedType = null, customX = null, customY = null) {
            let typeKey = forcedType;
            if (!typeKey) {
                const r = Math.random();
                if (wave === 1) typeKey = r < 0.8 ? 'rusher' : 'shooter';
                else if (wave === 2) typeKey = r < 0.55 ? 'rusher' : (r < 0.85 ? 'shooter' : 'splitter');
                else if (wave <= 4) {
                    if (r < 0.38) typeKey = 'rusher';
                    else if (r < 0.62) typeKey = 'shooter';
                    else if (r < 0.80) typeKey = 'splitter';
                    else if (r < 0.92) typeKey = 'shielder';
                    else typeKey = 'tank';
                } else {
                    if (r < 0.32) typeKey = 'rusher';
                    else if (r < 0.52) typeKey = 'shooter';
                    else if (r < 0.68) typeKey = 'splitter';
                    else if (r < 0.84) typeKey = 'shielder';
                    else typeKey = 'tank';
                }
            }

            const base = ENEMY_TYPES[typeKey];
            const scaleHp = 1 + (wave - 1) * 0.18;
            const scaleSpeed = 1 + Math.min(0.45, (wave - 1) * 0.03);

            let x = customX, y = customY;
            if (x === null || y === null) {
                const side = Math.floor(Math.random() * 4);
                const pad = 45;
                if (side === 0) { x = rand(0, width); y = -pad; }
                else if (side === 1) { x = width + pad; y = rand(0, height); }
                else if (side === 2) { x = rand(0, width); y = height + pad; }
                else { x = -pad; y = rand(0, height); }
            }

            enemies.push({
                type: typeKey,
                x, y, vx: 0, vy: 0,
                radius: base.radius,
                color: base.color,
                hp: Math.round(base.hp * scaleHp),
                maxHp: Math.round(base.hp * scaleHp),
                shieldAngle: 0,
                shieldActive: typeKey === 'shielder',
                speed: base.speed * scaleSpeed,
                score: base.score,
                xp: base.xp,
                shape: base.shape,
                angle: 0,
                shootTimer: rand(1.0, 2.4),
                hitFlash: 0
            });
        }

        // --- 10. БОЕВАЯ СИСТЕМА ---
        function shootPlayerWeapons() {
            const count = player.projectiles;
            const spreadAngle = 0.11;
            const startAngle = player.angle - ((count - 1) * spreadAngle) / 2;

            for (let i = 0; i < count; i++) {
                const a = startAngle + i * spreadAngle + rand(-0.02, 0.02);
                const muzzleX = player.x + Math.cos(player.angle) * (player.radius + 8);
                const muzzleY = player.y + Math.sin(player.angle) * (player.radius + 8);

                bullets.push({
                    x: muzzleX, y: muzzleY,
                    vx: Math.cos(a) * player.bulletSpeed,
                    vy: Math.sin(a) * player.bulletSpeed,
                    radius: player.bulletRadius,
                    damage: player.damage,
                    bouncesLeft: player.bounces,
                    pierceLeft: player.pierce,
                    hitIds: new Set(),
                    life: 1.6,
                    color: player.color,
                    trail: [{ x: muzzleX, y: muzzleY }]
                });
            }

            player.vx -= Math.cos(player.angle) * 26;
            player.vy -= Math.sin(player.angle) * 26;
            sound.playShoot(1 + (count - 1) * 0.04);
        }

        function triggerChainLightning(sourceEnemy, damage, jumps) {
            let current = sourceEnemy;
            const visited = new Set([sourceEnemy]);

            for (let i = 0; i < jumps; i++) {
                let nearest = null;
                let minDist = 215;

                for (const other of enemies) {
                    if (!visited.has(other) && other.hp > 0) {
                        const d = dist(current.x, current.y, other.x, other.y);
                        if (d < minDist) {
                            minDist = d;
                            nearest = other;
                        }
                    }
                }
                if (!nearest) break;
                visited.add(nearest);

                const hasArcRicochet = player && player.activeSynergies && player.activeSynergies.includes('arc_ricochet');
                const arcMult = hasArcRicochet ? 0.85 : 0.65;
                lightningArcs.push({
                    x1: current.x, y1: current.y, x2: nearest.x, y2: nearest.y, life: 0.16
                });
                damageEnemy(nearest, damage * arcMult, hasArcRicochet ? '#00f3ff' : '#ffe600', false);
                current = nearest;
            }
        }

        function damageEnemy(enemy, amount, color = '#00f3ff', allowChain = true) {
            if (enemy.hp <= 0) return;

            let dmgMult = 1;
            if (player && player.pointBlank) {
                const d = dist(player.x, player.y, enemy.x, enemy.y);
                if (d <= 180) dmgMult = 2.0;
            }

            const isCrit = Math.random() < (player ? player.critChance : 0.15);
            const finalDmg = Math.round(amount * dmgMult * (isCrit ? (player ? player.critMult : 1.5) : 1));
            enemy.hp -= finalDmg;
            enemy.hitFlash = 0.08;
            totalDamageDealt += finalDmg;

            spawnFloatingText(
                enemy.x + rand(-10, 10),
                enemy.y - enemy.radius,
                isCrit ? `${finalDmg}!` : `${finalDmg}`,
                isCrit ? '#ffe600' : (dmgMult > 1 ? '#ff8800' : '#ffffff'),
                isCrit ? 19 : (dmgMult > 1 ? 16 : 14)
            );

            if (allowChain && player && player.chainLightning > 0) {
                triggerChainLightning(enemy, finalDmg, player.chainLightning);
            }

            // Синергия ПРОБОЙНАЯ ДУГА
            if (allowChain && player && player.activeSynergies && player.activeSynergies.includes('pierce_arc') && player.pierce > 0) {
                let jumps = 0;
                let nearestList = enemies
                    .filter(o => o !== enemy && o.hp > 0)
                    .map(o => ({ e: o, d: dist(enemy.x, enemy.y, o.x, o.y) }))
                    .filter(o => o.d < 200)
                    .sort((a, b) => a.d - b.d);
                for (const item of nearestList) {
                    if (jumps >= 2) break;
                    lightningArcs.push({ x1: enemy.x, y1: enemy.y, x2: item.e.x, y2: item.e.y, life: 0.14 });
                    damageEnemy(item.e, finalDmg * 0.55, '#b829ff', false);
                    jumps++;
                }
            }

            if (allowChain && player && player.activeSynergies && player.activeSynergies.includes('shrapnel_nova') && Math.random() < 0.4) {
                const blastR = 78;
                const blastDmg = finalDmg * 0.55;
                spawnShockwave(enemy.x, enemy.y, blastR, '#ff8800', 2.5);
                spawnParticles(enemy.x, enemy.y, '#ff8800', 8, 50, 180, 3);
                for (const other of enemies) {
                    if (other !== enemy && other.hp > 0 && dist(enemy.x, enemy.y, other.x, other.y) <= blastR + other.radius) {
                        other.hp -= Math.round(blastDmg);
                        other.hitFlash = 0.06;
                        totalDamageDealt += Math.round(blastDmg);
                        if (other.hp <= 0) killEnemy(other);
                    }
                }
            }

            if (enemy.hp <= 0) {
                killEnemy(enemy);
            } else {
                sound.playHit(isCrit);
                const pCount = isCrit ? 7 : 4;
                spawnParticles(enemy.x, enemy.y, color, pCount, 40, 140, isCrit ? 3.2 : 2.5);
                if (isCrit || enemy.type === 'tank' || enemy.type === 'boss' || enemy.type === 'shielder') {
                    triggerHitStop(enemy.type === 'boss' ? 0.05 : 0.02);
                }
            }
        }

        function killEnemy(enemy) {
            kills++;
            careerStats.totalKills++;
            combo = Math.min(8.0, +(combo + 0.2).toFixed(1));
            comboTimer = MAX_COMBO_TIME;

            const gainedScore = Math.round(enemy.score * combo);
            score += gainedScore;

            const isBoss = enemy.type === 'boss';
            const isElite = isBoss || enemy.type === 'tank' || enemy.type === 'shielder';
            sound.playExplosion(isBoss ? 2.5 : (isElite ? 1.6 : 1));
            triggerShake(isBoss ? 20 : (isElite ? 10 : 6), isBoss ? 0.5 : (isElite ? 0.22 : 0.14));
            if (isElite) {
                triggerHitStop(isBoss ? 0.07 : 0.035);
            }

            spawnParticles(enemy.x, enemy.y, enemy.color, isBoss ? 60 : (isElite ? 28 : 20), 70, isBoss ? 450 : 280, isBoss ? 5.5 : 3.5);
            spawnShockwave(enemy.x, enemy.y, enemy.radius * 3.2, enemy.color, isBoss ? 5.5 : 2.5);

            if (enemy.type === 'splitter') {
                for (let i = 0; i < 2; i++) {
                    spawnEnemy('rusher', enemy.x + rand(-16, 16), enemy.y + rand(-16, 16));
                }
            }

            if (player && !player.noHeal && player.vampChance > 0 && Math.random() < player.vampChance) {
                const hasCrimson = player.activeSynergies && player.activeSynergies.includes('crimson_overdrive');
                const heal = hasCrimson ? 10 : 6;
                player.hp = Math.min(player.maxHp, player.hp + heal);
                if (hasCrimson) {
                    player.overdriveTimer = 3.0;
                }
                spawnFloatingText(player.x, player.y - 24, `+${heal} HP`, '#00ff88', 15);
            }

            const crystalCount = isBoss ? 14 : Math.max(1, Math.round(enemy.xp / 14));
            const xpPerCrystal = enemy.xp / crystalCount;
            for (let i = 0; i < crystalCount; i++) {
                const a = rand(0, Math.PI * 2);
                const spd = rand(50, 160);
                crystals.push({
                    x: enemy.x, y: enemy.y,
                    vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
                    xp: xpPerCrystal,
                    size: isBoss ? 6 : 4.5,
                    pulse: rand(0, Math.PI * 2)
                });
            }
        }

        function hurtPlayer(amount) {
            if (!player || player.invulnTimer > 0 || player.dashActiveTimer > 0) return;

            player.hp = Math.max(0, player.hp - amount);
            player.invulnTimer = 0.65;
            combo = 1.0;
            comboTimer = 0;

            const flash = document.getElementById('hpDamageFlash');
            flash.style.opacity = '0.85';
            setTimeout(() => { flash.style.opacity = '0'; }, 120);

            sound.playPlayerHurt();
            triggerShake(14, 0.28);
            triggerHitStop(0.04);
            spawnParticles(player.x, player.y, '#ff2a2a', 22, 80, 290, 4);
            spawnShockwave(player.x, player.y, 90, '#ff2a2a', 3);
            spawnFloatingText(player.x, player.y - 22, `-${amount}`, '#ff2a2a', 20);

            if (player.hp <= 0) {
                endGame();
            }
        }

        // --- 11. ПРОКАЧКА И МОДУЛИ В HUD ---
        function gainXp(amount) {
            const mult = getMetaXpMult();
            player.xp += amount * mult;
            if (player.xp >= player.xpToNext) {
                player.xp -= player.xpToNext;
                player.level++;
                player.xpToNext = Math.round(player.xpToNext * 1.32 + 20);
                openUpgradeMenu();
            }
        }

        function updateHudModulesBar() {
            const bar = document.getElementById('hudModulesBar');
            bar.innerHTML = '';
            if (!player) return;

            const activeSyns = getActiveSynergies(player);
            activeSyns.forEach(syn => {
                const synSlot = document.createElement('div');
                synSlot.className = 'hud-mod-slot hud-syn-slot cyber-clip-sm';
                synSlot.style.borderColor = syn.color;
                synSlot.innerHTML = `
                    <span style="font-size: 13px; font-weight: 800;">★</span>
                    <div class="hud-mod-tooltip cyber-clip-sm">
                        <div style="font-family: var(--font-mono); font-size: 11px; color: ${syn.color}; font-weight: 700;">СИНЕРГИЯ: ${syn.name}</div>
                        <div style="font-size: 11px; color: #cbd5e1; margin-top: 3px;">${syn.desc}</div>
                    </div>
                `;
                bar.appendChild(synSlot);
            });

            Object.entries(player.installedModules).forEach(([modId, lvl]) => {
                const mod = UPGRADES_POOL.find(u => u.id === modId);
                if (!mod) return;
                const slot = document.createElement('div');
                slot.className = 'hud-mod-slot cyber-clip-sm';
                slot.innerHTML = `
                    <span>${mod.icon}</span>
                    <span class="hud-mod-lvl">v${lvl}</span>
                    <div class="hud-mod-tooltip cyber-clip-sm">
                        <div style="font-family: var(--font-mono); font-size: 11px; color: var(--neon-cyan); font-weight: 700;">${mod.name} (УР. ${lvl})</div>
                        <div style="font-size: 11px; color: #cbd5e1; margin-top: 3px;">${mod.desc}</div>
                    </div>
                `;
                bar.appendChild(slot);
            });
        }

        function openUpgradeMenu() {
            gameState = STATE.UPGRADE;
            mouse.down = false;
            resetTouchSticks();
            setMobileControlsVisible(false);
            sound.playLevelUp();

            // Взвешенный пул: проклятые модули появляются реже
            const weighted = [];
            UPGRADES_POOL.forEach(u => {
                const weight = u.rarity === 'cursed' ? 1 : (u.rarity === 'legendary' ? 2 : (u.rarity === 'rare' ? 4 : 6));
                for (let w = 0; w < weight; w++) weighted.push(u);
            });
            const shuffled = weighted.sort(() => Math.random() - 0.5);
            const seen = new Set();
            const choices = [];
            for (const u of shuffled) {
                if (seen.has(u.id)) continue;
                seen.add(u.id);
                choices.push(u);
                if (choices.length >= 3) break;
            }

            const container = document.getElementById('upgradeCardsContainer');
            container.innerHTML = '';

            choices.forEach(upg => {
                const currentLvl = player.installedModules[upg.id] || 0;
                const card = document.createElement('div');
                card.className = `upgrade-card cyber-clip-sm ${upg.rarity}`;
                const rarityColor = upg.rarity === 'cursed' ? 'var(--neon-red)' : 'var(--neon-cyan)';
                card.innerHTML = `
                    <div class="card-icon cyber-clip-sm">${upg.icon}</div>
                    <div style="font-family: var(--font-mono); font-size: 11px; color: ${rarityColor}; margin-bottom: 4px;">${upg.rarityLabel} • УР. ${currentLvl + 1}</div>
                    <div style="font-family: var(--font-display); font-size: 15px; font-weight: 800; margin-bottom: 8px;">${upg.name}</div>
                    <div style="font-size: 13px; color: #94a3b8; line-height: 1.35;">${upg.desc}</div>
                `;
                card.addEventListener('click', () => {
                    upg.apply(player);
                    player.installedModules[upg.id] = currentLvl + 1;
                    const newSyns = refreshSynergies(true);
                    if (newSyns.length > 0) awardMedal('synergyFirst');
                    updateHudModulesBar();
                    sound.playPickup(10);
                    document.getElementById('upgradeScreen').classList.add('hidden');
                    gameState = STATE.PLAYING;
                    setMobileControlsVisible(true);
                    spawnShockwave(player.x, player.y, 160, upg.rarity === 'cursed' ? '#ff2a2a' : '#ffe600', 4);
                });
                container.appendChild(card);
            });

            document.getElementById('upgradeScreen').classList.remove('hidden');
        }

        // --- 12. УПРАВЛЕНИЕ ПАУЗОЙ (ESC) И ТЕКУЩИМИ УЛУЧШЕНИЯМИ ---
        function getCrossedReason(modId, p = player) {
            if (!p) return null;
            if (modId === 'dash_nova' && p.dashLocked) {
                return 'Скрещён: рывок заблокирован модулем «Ядро берсерка»';
            }
            if (modId === 'vampirism' && p.noHeal) {
                return 'Скрещён: лечение и вампиризм отключены';
            }
            return null;
        }

        function openCurrentUpgradesScreen() {
            if (!player) return;
            populateCurrentUpgradesScreen();
            document.getElementById('pauseScreen').classList.add('hidden');
            document.getElementById('currentUpgradesScreen').classList.remove('hidden');
        }

        function closeCurrentUpgradesScreen() {
            document.getElementById('currentUpgradesScreen').classList.add('hidden');
            if (gameState === STATE.PAUSED) {
                populatePauseScreen();
                document.getElementById('pauseScreen').classList.remove('hidden');
            }
        }

        function populateCurrentUpgradesScreen() {
    if (!player) return;
    const installed = player.installedModules || {};
    const foundListEl = document.getElementById('foundUpgradesList');
    const notFoundListEl = document.getElementById('notFoundUpgradesList');
    const countEl = document.getElementById('currentUpgradesCount');

    const activeSyns = getActiveSynergies(player);
    const activeSynIds = new Set(activeSyns.map(s => s.id));
    const inactiveSyns = MODULE_SYNERGIES.filter(syn => !activeSynIds.has(syn.id));

    const foundMods = [];
    const activeNotFoundMods = [];
    const crossedMods = [];

    UPGRADES_POOL.forEach(mod => {
        const lvl = installed[mod.id] || 0;
        if (lvl > 0) {
            foundMods.push({ mod, lvl });
        } else {
            const crossedReason = getCrossedReason(mod.id, player);
            if (crossedReason) {
                crossedMods.push({ mod, crossedReason });
            } else {
                activeNotFoundMods.push({ mod });
            }
        }
    });

    const totalFoundCount = foundMods.length + activeSyns.length;
    const totalAllCount = UPGRADES_POOL.length + MODULE_SYNERGIES.length;
    if (countEl) {
        countEl.textContent = `НАЙДЕНО: ${totalFoundCount} / ${totalAllCount}`;
    }

    if (foundListEl) {
        foundListEl.innerHTML = '';
        activeSyns.forEach(syn => {
            const synCard = document.createElement('div');
            synCard.className = 'upgrade-detail-card found cyber-clip-sm';
            synCard.style.borderColor = syn.color;
            synCard.innerHTML = `
                <div class="upgrade-detail-icon">${syn.icon}</div>
                <div>
                    <div class="upgrade-detail-meta" style="color: ${syn.color};">★ АКТИВНАЯ СИНЕРГИЯ</div>
                    <div class="upgrade-detail-name">${syn.name}</div>
                    <div class="upgrade-detail-req">Условие: ${syn.reqText}</div>
                    <div class="upgrade-detail-desc">${syn.desc}</div>
                </div>
            `;
            foundListEl.appendChild(synCard);
        });

        if (foundMods.length === 0 && activeSyns.length === 0) {
            foundListEl.innerHTML = `<div style="font-size: 12px; color: #64748b; font-family: var(--font-mono);">Улучшения и синергии ещё не найдены</div>`;
        } else {
            foundMods.forEach(({ mod, lvl }) => {
                const rarCol = mod.rarity === 'cursed'
                    ? 'var(--neon-red)'
                    : (mod.rarity === 'legendary' ? 'var(--neon-yellow)' : 'var(--neon-cyan)');
                const card = document.createElement('div');
                card.className = 'upgrade-detail-card found cyber-clip-sm';
                card.innerHTML = `
                    <div class="upgrade-detail-icon">${mod.icon}</div>
                    <div>
                        <div class="upgrade-detail-meta" style="color: ${rarCol};">${mod.rarityLabel} • УР. ${lvl}</div>
                        <div class="upgrade-detail-name">${mod.name}</div>
                        <div class="upgrade-detail-desc">${mod.desc}</div>
                    </div>
                `;
                foundListEl.appendChild(card);
            });
        }
    }

    if (notFoundListEl) {
        notFoundListEl.innerHTML = '';

        const orderedNotFound = [
            ...activeNotFoundMods.map(item => ({ kind: 'mod', ...item, isCrossed: false })),
            ...inactiveSyns.map(syn => ({ kind: 'synergy', syn, isCrossed: false })),
            ...crossedMods.map(item => ({ kind: 'mod', ...item, isCrossed: true }))
        ];

        if (orderedNotFound.length === 0) {
            notFoundListEl.innerHTML = `<div style="font-size: 12px; color: #64748b; font-family: var(--font-mono);">Все модули и синергии уже найдены</div>`;
        } else {
            orderedNotFound.forEach(entry => {
                if (entry.kind === 'synergy') {
                    const { syn } = entry;
                    const card = document.createElement('div');
                    card.className = 'upgrade-detail-card not-found cyber-clip-sm';
                    card.innerHTML = `
                        <div class="upgrade-detail-icon">${syn.icon}</div>
                        <div>
                            <div class="upgrade-detail-meta" style="color: #94a3b8;">СИНЕРГИЯ • НЕ НАЙДЕНА</div>
                            <div class="upgrade-detail-name">${syn.name}</div>
                            <div class="upgrade-detail-req">Нужно: ${syn.reqText}</div>
                            <div class="upgrade-detail-desc">${syn.desc}</div>
                        </div>
                    `;
                    notFoundListEl.appendChild(card);
                } else {
                    const { mod, isCrossed, crossedReason } = entry;
                    const card = document.createElement('div');
                    card.className = `upgrade-detail-card ${isCrossed ? 'crossed' : 'not-found'} cyber-clip-sm`;
                    card.innerHTML = `
                        <div class="upgrade-detail-icon">${mod.icon}</div>
                        <div>
                            <div class="upgrade-detail-meta" style="color: ${isCrossed ? 'var(--neon-red)' : '#94a3b8'};">${isCrossed ? '✕ СКРЕЩЕН' : 'НЕ НАЙДЕН'}</div>
                            <div class="upgrade-detail-name">${mod.name}</div>
                            <div class="upgrade-detail-desc">${isCrossed ? `${crossedReason}. ${mod.desc}` : mod.desc}</div>
                        </div>
                    `;
                    notFoundListEl.appendChild(card);
                }
            });
        }
    }
}

        function togglePause() {
            if (gameState === STATE.PLAYING) {
                gameState = STATE.PAUSED;
                mouse.down = false;
                resetTouchSticks();
                setMobileControlsVisible(false);
                populatePauseScreen();
                document.getElementById('pauseScreen').classList.remove('hidden');
            } else if (gameState === STATE.PAUSED) {
                resumeGame();
            }
        }

        function resumeGame() {
            if (gameState !== STATE.PAUSED) return;
            document.getElementById('currentUpgradesScreen').classList.add('hidden');
            document.getElementById('pauseScreen').classList.add('hidden');
            gameState = STATE.PLAYING;
            setMobileControlsVisible(true);
            lastTime = performance.now();
        }

        function populatePauseScreen() {
            if (!player) return;
            document.getElementById('pauseShipTitle').textContent = `КОР: ${player.className}`;

            document.getElementById('pStatHp').textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
            document.getElementById('pStatDmg').textContent = Math.round(player.damage);
            document.getElementById('pStatRate').textContent = `${player.fireRate.toFixed(1)} / СЕК`;
            document.getElementById('pStatProj').textContent = player.projectiles;
            document.getElementById('pStatCrit').textContent = `${Math.round(player.critChance * 100)}% / x${player.critMult.toFixed(1)}`;
            document.getElementById('pStatSpeed').textContent = Math.round(player.speed);
            document.getElementById('pStatDash').textContent = `${player.dashCooldown.toFixed(2)} СЕК`;
            document.getElementById('pStatPierce').textContent = `${player.pierce} / ${player.bounces}`;
            document.getElementById('pStatVamp').textContent = `${Math.round(player.vampChance * 100)}%`;
            document.getElementById('pStatDrones').textContent = player.drones;

            document.getElementById('pRunWave').textContent = wave;
            document.getElementById('pRunTime').textContent = formatTime(survivalSeconds);
            document.getElementById('pRunKills').textContent = kills;
            document.getElementById('pRunCrystals').textContent = crystalsCollected;
            document.getElementById('pRunDamage').textContent = totalDamageDealt.toLocaleString('ru-RU');
            document.getElementById('pRunLevel').textContent = player.level;
            document.getElementById('pRunScore').textContent = score.toLocaleString('ru-RU');
            document.getElementById('pRunBest').textContent = Math.max(score, careerStats.bestScore).toLocaleString('ru-RU');

            const activeSyns = getActiveSynergies(player);
            const modGrid = document.getElementById('pauseModulesGrid');
            const entries = Object.entries(player.installedModules);
            if (entries.length === 0) {
                modGrid.innerHTML = `<div style="font-size: 12px; color: #64748b; font-family: var(--font-mono); grid-column: 1 / -1;">Модули ещё не установлены</div>`;
            } else {
                modGrid.innerHTML = '';
                activeSyns.forEach(syn => {
                    const sDiv = document.createElement('div');
                    sDiv.className = 'pause-mod-card cyber-clip-sm';
                    sDiv.style.borderColor = syn.color;
                    sDiv.innerHTML = `
                        <span style="font-size: 16px; color: ${syn.color};">★</span>
                        <div>
                            <div style="font-family: var(--font-mono); font-size: 10px; color: ${syn.color}; font-weight: 700;">СИНЕРГИЯ</div>
                            <div style="font-family: var(--font-mono); font-size: 11px; color: #fff; font-weight: 700;">${syn.name}</div>
                        </div>
                    `;
                    modGrid.appendChild(sDiv);
                });
                entries.forEach(([modId, lvl]) => {
                    const mod = UPGRADES_POOL.find(u => u.id === modId);
                    if (!mod) return;
                    const div = document.createElement('div');
                    div.className = 'pause-mod-card cyber-clip-sm';
                    div.innerHTML = `
                        <span style="font-size: 18px;">${mod.icon}</span>
                        <div>
                            <div style="font-family: var(--font-mono); font-size: 11px; color: #fff; font-weight: 700;">${mod.name}</div>
                            <div style="font-family: var(--font-mono); font-size: 10px; color: var(--neon-yellow);">УРОВЕНЬ ${lvl}</div>
                        </div>
                    `;
                    modGrid.appendChild(div);
                });
            }

            ensurePauseFullscreenRow();
            syncSettingsUI();
        }

        // --- 13. ЗАПУСК, ЗАВЕРШЕНИЕ И ВОЗВРАТ В ГЛАВНОЕ МЕНЮ ---
        function setMobileControlsVisible(visible) {
            const mc = document.getElementById('mobileControls');
            if (!mc) return;
            mc.classList.toggle('active', !!visible);
        }

        function startGame() {
            sound.init();
            requestMobileFullscreen();
            resizeCanvas();
            player = createPlayer();
            bullets = [];
            enemyBullets = [];
            enemies = [];
            particles = [];
            crystals = [];
            floatingTexts = [];
            lightningArcs = [];
            shockwaves = [];

            score = 0;
            kills = 0;
            crystalsCollected = 0;
            totalDamageDealt = 0;
            survivalSeconds = 0;
            combo = 1.0;
            comboTimer = 0;
            hudSyncTimer = 0;

            resetTouchSticks();
            createMobileFullscreenButton();
            updateHudModulesBar();
            updateHUD();
            renderRadar();
            document.getElementById('hudShipName').textContent = `КОР: ${player.className}`;
            document.getElementById('hudShipName').style.color = player.color;

            hideAllOverlays();
            document.getElementById('hud').classList.add('visible');
            setMobileControlsVisible(true);

            gameState = STATE.PLAYING;
            lastTime = performance.now();
            startWave(1);
        }

        function returnToMainMenu() {
            saveCareer();
            hideAllOverlays();
            resetTouchSticks();
            setMobileControlsVisible(false);
            document.getElementById('hud').classList.remove('visible');
            updateCareerUI();
            initDemoArena();
            gameState = STATE.MENU;
            document.getElementById('startScreen').classList.remove('hidden');
        }

        function endGame() {
            gameState = STATE.GAMEOVER;
            mouse.down = false;
            resetTouchSticks();
            setMobileControlsVisible(false);
            document.getElementById('hud').classList.remove('visible');

            let isNewRecord = false;
            if (score > careerStats.bestScore) {
                careerStats.bestScore = score;
                isNewRecord = true;
            }
            if (wave > careerStats.maxWave) {
                careerStats.maxWave = wave;
            }
            careerStats.totalRuns = (careerStats.totalRuns || 0) + 1;

            const coresEarned = Math.max(1, Math.floor(wave * 0.6) + Math.floor(score / 80000) + Math.floor(Math.log10(score + 10) * 1.5));
            metaProgress.cores += coresEarned;
            careerStats.cores = metaProgress.cores;
            saveMeta();
            saveCareer();

            if (wave >= 8) awardMedal('wave8');
            if (wave >= 12) awardMedal('wave12');
            if (score >= 25000) awardMedal('score25k');
            if (score >= 75000) awardMedal('score75k');
            if (wave >= 12) awardMedal('boss3');

            document.getElementById('finalScore').textContent = score.toLocaleString('ru-RU');
            document.getElementById('finalWaveTime').textContent = `${wave} / ${formatTime(survivalSeconds)}`;
            document.getElementById('finalKills').textContent = kills;
            document.getElementById('finalDamage').textContent = totalDamageDealt.toLocaleString('ru-RU');
            document.getElementById('newRecordBadge').style.display = isNewRecord ? 'block' : 'none';

            let coresEl = document.getElementById('finalCoresEarned');
            if (!coresEl) {
                const statsRow = document.querySelector('.gameover-stats');
                if (statsRow) {
                    const box = document.createElement('div');
                    box.className = 'stat-box cyber-clip-sm';
                    box.innerHTML = `<div class="stat-label">КИБЕР-ЯДРА</div><div class="stat-val" id="finalCoresEarned" style="color: var(--neon-cyan);">+0</div>`;
                    statsRow.appendChild(box);
                    coresEl = document.getElementById('finalCoresEarned');
                }
            }
            if (coresEl) coresEl.textContent = `+${coresEarned}`;

            const goMods = document.getElementById('gameOverModulesGrid');
            const entries = player ? Object.entries(player.installedModules) : [];
            if (entries.length === 0) {
                goMods.innerHTML = `<div style="font-size: 12px; color: #64748b; font-family: var(--font-mono);">Модули не были установлены</div>`;
            } else {
                goMods.innerHTML = '';
                entries.forEach(([modId, lvl]) => {
                    const mod = UPGRADES_POOL.find(u => u.id === modId);
                    if (!mod) return;
                    const div = document.createElement('div');
                    div.className = 'pause-mod-card cyber-clip-sm';
                    const col = mod.rarity === 'cursed' ? 'var(--neon-red)' : 'var(--neon-cyan)';
                    div.innerHTML = `
                        <span style="font-size: 18px;">${mod.icon}</span>
                        <div>
                            <div style="font-family: var(--font-mono); font-size: 11px; color: #fff;">${mod.name}</div>
                            <div style="font-family: var(--font-mono); font-size: 10px; color: ${col};">УР. ${lvl}</div>
                        </div>
                    `;
                    goMods.appendChild(div);
                });
            }

            document.getElementById('gameOverScreen').classList.remove('hidden');
            updateCareerUI();
        }

        function hideAllOverlays() {
            ['startScreen', 'codexScreen', 'settingsScreen', 'pauseScreen', 'currentUpgradesScreen', 'upgradeScreen', 'gameOverScreen']
                .forEach(id => document.getElementById(id).classList.add('hidden'));
        }

        // --- 14. ИНИЦИАЛИЗАЦИЯ UI МЕНЮ, КОДЕКСА И НАСТРОЕК ---
        function renderShipSelector() {
            const container = document.getElementById('shipSelectorContainer');
            container.innerHTML = '';
            SHIP_CLASSES.forEach(ship => {
                const card = document.createElement('div');
                card.className = `ship-card cyber-clip-sm ${ship.id === selectedShipId ? 'selected' : ''}`;
                card.innerHTML = `
                    <div class="ship-card-header">
                        <span class="ship-name" style="color: ${ship.color};">${ship.name}</span>
                        <span class="ship-tag" style="color: ${ship.color};">${ship.tag}</span>
                    </div>
                    <div class="ship-desc">${ship.desc}</div>
                    <div class="ship-stat-bars">
                        <div class="mini-stat-row"><span>БРОНЯ</span><div class="mini-bar"><div class="mini-bar-fill" style="width:${ship.bars.hp}%; background:${ship.color};"></div></div></div>
                        <div class="mini-stat-row"><span>СКОРОСТЬ</span><div class="mini-bar"><div class="mini-bar-fill" style="width:${ship.bars.spd}%; background:${ship.color};"></div></div></div>
                        <div class="mini-stat-row"><span>ОГН. МОЩЬ</span><div class="mini-bar"><div class="mini-bar-fill" style="width:${ship.bars.dmg}%; background:${ship.color};"></div></div></div>
                    </div>
                `;
                card.addEventListener('click', () => {
                    selectedShipId = ship.id;
                    sound.init();
                    sound.playPickup(4);
                    renderShipSelector();
                });
                container.appendChild(card);
            });
        }

        function updateCareerUI() {
            document.getElementById('careerBestScore').textContent = careerStats.bestScore.toLocaleString('ru-RU');
            document.getElementById('careerMaxWave').textContent = careerStats.maxWave;
            document.getElementById('careerTotalKills').textContent = careerStats.totalKills.toLocaleString('ru-RU');
            const coresEl = document.getElementById('careerCores');
            if (coresEl) coresEl.textContent = metaProgress.cores;
            renderMetaShop();
            renderMedals();
        }

        const META_UNLOCK_DEFS = [
            { id: 'hull_boost', name: 'УСИЛЕНИЕ КОРПУСА', desc: '+8 макс. HP на старте', max: 5, cost: 8, icon: '🛡️' },
            { id: 'xp_boost', name: 'УСКОРЕНИЕ СИНТЕЗА', desc: '+6% к получаемому XP', max: 5, cost: 10, icon: '⚡' },
            { id: 'crit_edge', name: 'КРИТ-КРОМКА', desc: '+2% шанса крита на старте', max: 5, cost: 12, icon: '💥' }
        ];

        function renderMetaShop() {
            let shop = document.getElementById('metaShop');
            if (!shop) {
                const career = document.querySelector('.career-stats');
                if (!career || !career.parentNode) return;
                const section = document.createElement('div');
                section.style.marginBottom = '14px';
                section.innerHTML = `
                    <div class="section-heading">03 // МЕТА-ПРОГРЕССИЯ (КИБЕР-ЯДРА: <span id="careerCores">${metaProgress.cores}</span>)</div>
                    <div id="metaShop" class="meta-shop"></div>
                    <div class="section-heading" style="margin-top:12px;">04 // МЕДАЛИ И ЦЕЛИ</div>
                    <div id="medalsGrid" class="medals-grid"></div>
                `;
                career.parentNode.insertBefore(section, career.nextSibling);
                shop = document.getElementById('metaShop');
            }
            const coresLabel = document.getElementById('careerCores');
            if (coresLabel) coresLabel.textContent = metaProgress.cores;

            shop.innerHTML = '';
            META_UNLOCK_DEFS.forEach(def => {
                const lvl = metaProgress.unlocks[def.id] || 0;
                const atMax = lvl >= def.max;
                const canBuy = !atMax && metaProgress.cores >= def.cost;
                const card = document.createElement('div');
                card.className = 'meta-card cyber-clip-sm';
                card.innerHTML = `
                    <div style="font-size:18px;">${def.icon}</div>
                    <div style="flex:1;text-align:left;">
                        <div style="font-family:var(--font-mono);font-size:11px;color:var(--neon-cyan);">${def.name} · УР.${lvl}/${def.max}</div>
                        <div style="font-size:11px;color:#94a3b8;">${def.desc}</div>
                    </div>
                    <button class="toggle-btn ${canBuy ? '' : 'off'} cyber-clip-sm" style="min-width:70px;padding:4px 8px;font-size:11px;" ${atMax || !canBuy ? 'disabled' : ''}>
                        ${atMax ? 'МАКС' : def.cost + ' ⬡'}
                    </button>
                `;
                const btn = card.querySelector('button');
                if (canBuy) {
                    btn.addEventListener('click', () => {
                        metaProgress.cores -= def.cost;
                        metaProgress.unlocks[def.id] = lvl + 1;
                        saveMeta();
                        sound.init();
                        sound.playLevelUp();
                        updateCareerUI();
                    });
                }
                shop.appendChild(card);
            });
        }

        const MEDAL_DEFS = [
            { id: 'wave8', name: 'ВОЛНА 8', desc: 'Дойти до 8-й волны' },
            { id: 'wave12', name: 'ВОЛНА 12', desc: 'Дойти до 12-й волны' },
            { id: 'score25k', name: '25K ОЧКОВ', desc: 'Набрать 25 000 очков' },
            { id: 'score75k', name: '75K ОЧКОВ', desc: 'Набрать 75 000 очков' },
            { id: 'boss3', name: 'ТРИ БОССА', desc: 'Пережить 3 босса (волна 12+)' },
            { id: 'synergyFirst', name: 'СИНЕРГИЯ', desc: 'Активировать первую синергию' }
        ];

        function renderMedals() {
            const grid = document.getElementById('medalsGrid');
            if (!grid) return;
            grid.innerHTML = '';
            MEDAL_DEFS.forEach(m => {
                const unlocked = !!medals[m.id];
                const el = document.createElement('div');
                el.className = 'medal-chip cyber-clip-sm' + (unlocked ? ' unlocked' : '');
                el.innerHTML = `
                    <span style="opacity:${unlocked ? 1 : 0.35};">${unlocked ? '★' : '☆'}</span>
                    <div>
                        <div style="font-family:var(--font-mono);font-size:10px;color:${unlocked ? 'var(--neon-yellow)' : '#64748b'};">${m.name}</div>
                        <div style="font-size:10px;color:#94a3b8;">${m.desc}</div>
                    </div>
                `;
                grid.appendChild(el);
            });
        }

        function renderCodex(tab = 'modules') {
            const grid = document.getElementById('codexGrid');
            grid.innerHTML = '';
            if (tab === 'modules') {
                UPGRADES_POOL.forEach(m => {
                    const item = document.createElement('div');
                    item.className = 'codex-item cyber-clip-sm';
                    const rarCol = m.rarity === 'cursed' ? 'var(--neon-red)' : (m.rarity === 'legendary' ? 'var(--neon-yellow)' : 'var(--neon-cyan)');
                    item.innerHTML = `
                        <div class="codex-icon">${m.icon}</div>
                        <div>
                            <div style="font-family: var(--font-mono); font-size: 10px; color: ${rarCol};">${m.rarityLabel}</div>
                            <div style="font-family: var(--font-display); font-size: 13px; font-weight: 700; margin: 2px 0;">${m.name}</div>
                            <div style="font-size: 12px; color: #94a3b8;">${m.desc}</div>
                        </div>
                    `;
                    grid.appendChild(item);
                });
                MODULE_SYNERGIES.forEach(syn => {
                    const item = document.createElement('div');
                    item.className = 'codex-item cyber-clip-sm';
                    item.style.borderColor = syn.color;
                    item.innerHTML = `
                        <div class="codex-icon">${syn.icon}</div>
                        <div>
                            <div style="font-family: var(--font-mono); font-size: 10px; color: ${syn.color};">СИНЕРГИЯ • ${syn.reqText}</div>
                            <div style="font-family: var(--font-display); font-size: 13px; font-weight: 700; margin: 2px 0;">${syn.name}</div>
                            <div style="font-size: 12px; color: #94a3b8;">${syn.desc}</div>
                        </div>
                    `;
                    grid.appendChild(item);
                });
            } else {
                Object.values(ENEMY_TYPES).forEach(e => {
                    const item = document.createElement('div');
                    item.className = 'codex-item cyber-clip-sm';
                    item.innerHTML = `
                        <div class="codex-icon" style="color:${e.color};">${e.icon}</div>
                        <div>
                            <div style="font-family: var(--font-mono); font-size: 10px; color: ${e.color};">БАЗОВОЕ HP: ${e.hp} • ОЧКИ: ${e.score}</div>
                            <div style="font-family: var(--font-display); font-size: 13px; font-weight: 700; margin: 2px 0;">${e.name}</div>
                            <div style="font-size: 12px; color: #94a3b8;">${e.desc}</div>
                        </div>
                    `;
                    grid.appendChild(item);
                });
            }
        }

        function syncSettingsUI() {
            const volPct = Math.round(userSettings.sfxVolume * 100);
            document.getElementById('sfxVolumeSlider').value = volPct;
            document.getElementById('sfxVolumeVal').textContent = `${volPct}%`;
            document.getElementById('pauseSfxSlider').value = volPct;

            const shakePct = Math.round(userSettings.shakeMultiplier * 100);
            document.getElementById('shakeIntensitySlider').value = shakePct;
            document.getElementById('shakeIntensityVal').textContent = `${shakePct}%`;

            const lowPerfBtns = [document.getElementById('lowPerfToggle'), document.getElementById('pauseLowPerfToggle')];
            lowPerfBtns.forEach(btn => {
                if (!btn) return;
                btn.textContent = userSettings.lowPerfMode ? 'ВКЛ' : 'ВЫКЛ';
                btn.classList.toggle('off', !userSettings.lowPerfMode);
            });

            const pShakeBtn = document.getElementById('pauseShakeToggle');
            const shakeOn = userSettings.shakeMultiplier > 0;
            pShakeBtn.textContent = shakeOn ? 'ВКЛ' : 'ВЫКЛ';
            pShakeBtn.classList.toggle('off', !shakeOn);

            const autoBtns = [document.getElementById('autoFireToggle'), document.getElementById('pauseAutoFireToggle')];
            autoBtns.forEach(btn => {
                btn.textContent = userSettings.autoFire ? 'ВКЛ' : 'ВЫКЛ';
                btn.classList.toggle('off', !userSettings.autoFire);
            });
            document.getElementById('hudAutoFire').textContent = `АВТО-ОГОНЬ: ${userSettings.autoFire ? 'ВКЛ' : 'ВЫКЛ'}`;

            const dmgBtn = document.getElementById('damageNumbersToggle');
            dmgBtn.textContent = userSettings.showDamage ? 'ВКЛ' : 'ВЫКЛ';
            dmgBtn.classList.toggle('off', !userSettings.showDamage);

            syncFullscreenUI();
        }

        // --- 15. ФОНОВЫЙ ДЕМО-РЕЖИМ В ГЛАВНОМ МЕНЮ ---
        function initDemoArena() {
            demoEnemies = [];
            const types = ['rusher', 'shooter', 'splitter', 'tank'];
            for (let i = 0; i < 10; i++) {
                const t = ENEMY_TYPES[types[i % types.length]];
                demoEnemies.push({
                    x: rand(60, width - 60),
                    y: rand(60, height - 60),
                    vx: rand(-90, 90),
                    vy: rand(-90, 90),
                    radius: t.radius,
                    color: t.color,
                    shape: t.shape,
                    angle: rand(0, Math.PI * 2)
                });
            }
        }

        function updateDemoBackground(dt) {
            for (const de of demoEnemies) {
                de.x += de.vx * dt;
                de.y += de.vy * dt;
                de.angle += dt * 1.8;
                if (de.x < 30 || de.x > width - 30) de.vx *= -1;
                if (de.y < 30 || de.y > height - 30) de.vy *= -1;
            }
            if (!LOW_PERF_OPTIMIZATIONS && Math.random() < 0.22) {
                const colors = ['#00f3ff', '#ff007f', '#b829ff', '#00ff88'];
                spawnParticles(rand(0, width), rand(0, height), colors[Math.floor(Math.random() * colors.length)], 3, 20, 90, 2.5);
            }
            updateVisualEffects(dt);
        }

        // --- 16. ИГРОВОЙ ЦИКЛ ОБНОВЛЕНИЯ ---
        function update(dt) {
            globalTime += dt;
            bgGridOffset = (bgGridOffset + 28 * dt) % 100;

            if (shakeTime > 0) {
                shakeTime -= dt;
                if (shakeTime <= 0) shakeIntensity = 0;
            }

            if (gameState === STATE.MENU) {
                updateDemoBackground(dt);
                return;
            }

            if (gameState !== STATE.PLAYING) return;

            if (hitStopTimer > 0) {
                hitStopTimer -= dt;
                return;
            }

            survivalSeconds += dt;

            if (comboTimer > 0) {
                comboTimer -= dt;
                if (comboTimer <= 0) combo = 1.0;
            }

            if (enemiesToSpawn > 0) {
                spawnTimer -= dt;
                if (spawnTimer <= 0) {
                    spawnEnemy();
                    enemiesToSpawn--;
                    spawnTimer = Math.max(0.28, 1.05 - wave * 0.05);
                }
            } else if (enemies.length === 0) {
                waveTimer += dt;
                if (waveTimer >= 1.1) {
                    waveTimer = 0;
                    startWave(wave + 1);
                    spawnFloatingText(width / 2, height * 0.28, `ВОЛНА ${wave}`, '#00f3ff', 28);
                }
            }

            if (rightStick.active && (Math.abs(rightStick.dx) > 0.12 || Math.abs(rightStick.dy) > 0.12)) {
                player.angle = rightStick.angle;
            } else if (isTouchDevice && leftStick.active && (Math.abs(leftStick.dx) > 0.12 || Math.abs(leftStick.dy) > 0.12)) {
                player.angle = Math.atan2(leftStick.dy, leftStick.dx);
            } else if (!isTouchDevice) {
                player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
            }

            if (player.invulnTimer > 0) player.invulnTimer -= dt;
            if (player.dashTimer > 0) player.dashTimer = Math.max(0, player.dashTimer - dt);

            if (player.dashActiveTimer > 0) {
                player.dashActiveTimer -= dt;
                const dashSpeed = player.speed * 3.3;
                player.x += player.dashDirX * dashSpeed * dt;
                player.y += player.dashDirY * dashSpeed * dt;
                const lastT = player.trail[player.trail.length - 1];
                if (!lastT || dist(lastT.x, lastT.y, player.x, player.y) >= 14) {
                    player.trail.push({ x: player.x, y: player.y, angle: player.angle, alpha: 0.65 });
                    if (player.trail.length > 5) player.trail.shift();
                }
            } else {
                let ix = 0, iy = 0;
                if (leftStick.active) {
                    ix = leftStick.dx;
                    iy = leftStick.dy;
                } else {
                    if (keys['KeyW'] || keys['ArrowUp']) iy -= 1;
                    if (keys['KeyS'] || keys['ArrowDown']) iy += 1;
                    if (keys['KeyA'] || keys['ArrowLeft']) ix -= 1;
                    if (keys['KeyD'] || keys['ArrowRight']) ix += 1;

                    if (ix !== 0 || iy !== 0) {
                        const len = Math.hypot(ix, iy);
                        ix /= len; iy /= len;
                    }
                }

                const targetVx = ix * player.speed;
                const targetVy = iy * player.speed;
                player.vx += (targetVx - player.vx) * Math.min(1, dt * 14);
                player.vy += (targetVy - player.vy) * Math.min(1, dt * 14);

                player.x += player.vx * dt;
                player.y += player.vy * dt;
            }

            const margin = player.radius + 6;
            player.x = Math.max(margin, Math.min(width - margin, player.x));
            player.y = Math.max(margin, Math.min(height - margin, player.y));

            for (let i = player.trail.length - 1; i >= 0; i--) {
                player.trail[i].alpha -= dt * 3.8;
                if (player.trail[i].alpha <= 0) player.trail.splice(i, 1);
            }

            if (player.overdriveTimer > 0) {
                player.overdriveTimer = Math.max(0, player.overdriveTimer - dt);
            }
            const effFireRate = player.fireRate * (player.overdriveTimer > 0 ? 1.25 : 1.0);

            if (player.fireCooldown > 0) player.fireCooldown -= dt;
            const rightStickFiring = rightStick.active && Math.hypot(rightStick.dx, rightStick.dy) > 0.22;
            if ((mouse.down || rightStickFiring || userSettings.autoFire) && player.fireCooldown <= 0) {
                shootPlayerWeapons();
                player.fireCooldown = 1 / effFireRate;
            }

            if (player.drones > 0) {
                const hasDroneSwarm = player.activeSynergies && player.activeSynergies.includes('drone_swarm');
                player.droneAngle += dt * (hasDroneSwarm ? 4.8 : 3.4);
                const orbitR = 54;
                let fireDronePulse = false;
                if (hasDroneSwarm) {
                    player.droneShotTimer -= dt;
                    if (player.droneShotTimer <= 0 && enemies.length > 0) {
                        player.droneShotTimer = 1.15;
                        fireDronePulse = true;
                    }
                }
                for (let i = 0; i < player.drones; i++) {
                    const a = player.droneAngle + (i * Math.PI * 2) / player.drones;
                    const dx = player.x + Math.cos(a) * orbitR;
                    const dy = player.y + Math.sin(a) * orbitR;
                    if (fireDronePulse) {
                        let nearestE = null;
                        let bestD = 380;
                        for (const e of enemies) {
                            if (e.hp > 0) {
                                const dd = dist(dx, dy, e.x, e.y);
                                if (dd < bestD) { bestD = dd; nearestE = e; }
                            }
                        }
                        if (nearestE) {
                            const ang = Math.atan2(nearestE.y - dy, nearestE.x - dx);
                            bullets.push({
                                x: dx, y: dy,
                                vx: Math.cos(ang) * 760,
                                vy: Math.sin(ang) * 760,
                                radius: 3.5,
                                damage: player.damage * 0.55,
                                bouncesLeft: 0,
                                pierceLeft: 0,
                                hitIds: new Set(),
                                life: 0.7,
                                color: '#00ff88',
                                trail: [{ x: dx, y: dy }]
                            });
                        }
                    }

                    for (const e of enemies) {
                        if (dist(dx, dy, e.x, e.y) < e.radius + 9) {
                            if (!e.droneHitTimer || e.droneHitTimer <= 0) {
                                damageEnemy(e, player.damage * 0.75, '#00ff88', false);
                                e.droneHitTimer = 0.25;
                            }
                        }
                    }
                    for (let j = enemyBullets.length - 1; j >= 0; j--) {
                        if (dist(dx, dy, enemyBullets[j].x, enemyBullets[j].y) < 12) {
                            spawnParticles(enemyBullets[j].x, enemyBullets[j].y, '#00ff88', 5, 30, 100, 2);
                            enemyBullets.splice(j, 1);
                        }
                    }
                }
            }

            // Пули игрока (короткий аккуратный след без «палки» при низком FPS)
            for (let i = bullets.length - 1; i >= 0; i--) {
                const b = bullets[i];
                b.x += b.vx * dt;
                b.y += b.vy * dt;
                b.life -= dt;

                const lastTrail = b.trail[b.trail.length - 1];
                if (!lastTrail || dist(lastTrail.x, lastTrail.y, b.x, b.y) >= 10) {
                    b.trail.push({ x: b.x, y: b.y });
                    if (b.trail.length > 3) b.trail.shift();
                }

                let bounced = false;
                if (b.x < b.radius) { b.x = b.radius; b.vx *= -1; bounced = true; }
                else if (b.x > width - b.radius) { b.x = width - b.radius; b.vx *= -1; bounced = true; }
                if (b.y < b.radius) { b.y = b.radius; b.vy *= -1; bounced = true; }
                else if (b.y > height - b.radius) { b.y = height - b.radius; b.vy *= -1; bounced = true; }

                if (bounced) {
                    b.trail = [{ x: b.x, y: b.y }];
                    if (b.bouncesLeft > 0) {
                        b.bouncesLeft--;
                        b.hitIds.clear();
                        spawnParticles(b.x, b.y, b.color, 5, 40, 120, 2);
                        if (player && player.activeSynergies && player.activeSynergies.includes('arc_ricochet')) {
                            let targetE = null;
                            let minD = 250;
                            for (const e of enemies) {
                                if (e.hp > 0) {
                                    const dd = dist(b.x, b.y, e.x, e.y);
                                    if (dd < minD) { minD = dd; targetE = e; }
                                }
                            }
                            if (targetE) {
                                lightningArcs.push({ x1: b.x, y1: b.y, x2: targetE.x, y2: targetE.y, life: 0.16 });
                                damageEnemy(targetE, b.damage * 0.75, '#00f3ff', false);
                            }
                        }
                    } else {
                        bullets.splice(i, 1);
                        continue;
                    }
                }

                if (b.life <= 0) {
                    bullets.splice(i, 1);
                    continue;
                }

                let removeBullet = false;
                for (const e of enemies) {
                    if (e.hp > 0 && !b.hitIds.has(e) && dist(b.x, b.y, e.x, e.y) < e.radius + b.radius) {
                        // Щитоносец: фронтальный щит блокирует снаряды спереди
                        if (e.type === 'shielder' && e.shieldActive) {
                            const toBullet = Math.atan2(b.y - e.y, b.x - e.x);
                            let angleDiff = Math.abs(toBullet - e.shieldAngle);
                            while (angleDiff > Math.PI) angleDiff = Math.abs(angleDiff - Math.PI * 2);
                            if (angleDiff < 1.05) {
                                b.hitIds.add(e);
                                spawnParticles(b.x, b.y, '#38bdf8', 6, 30, 100, 2.2);
                                spawnFloatingText(e.x, e.y - e.radius - 8, 'БЛОК', '#38bdf8', 12);
                                removeBullet = true;
                                break;
                            }
                        }

                        b.hitIds.add(e);
                        damageEnemy(e, b.damage, b.color, true);

                        const pushFactor = e.type === 'boss' ? 4 : (e.type === 'tank' || e.type === 'shielder' ? 16 : 45);
                        const bAngle = Math.atan2(b.vy, b.vx);
                        e.x += Math.cos(bAngle) * pushFactor * 0.12;
                        e.y += Math.sin(bAngle) * pushFactor * 0.12;

                        if (b.pierceLeft > 0) b.pierceLeft--;
                        else { removeBullet = true; break; }
                    }
                }

                if (removeBullet) bullets.splice(i, 1);
            }

            // Враги
            for (let i = enemies.length - 1; i >= 0; i--) {
                const e = enemies[i];
                if (e.hp <= 0) {
                    enemies.splice(i, 1);
                    continue;
                }

                if (e.hitFlash > 0) e.hitFlash -= dt;
                if (e.droneHitTimer > 0) e.droneHitTimer -= dt;

                const toPlayerAngle = Math.atan2(player.y - e.y, player.x - e.x);
                const dToPlayer = dist(e.x, e.y, player.x, player.y);

                if (e.type === 'rusher' || e.type === 'splitter') {
                    e.angle += dt * 4;
                    e.vx = Math.cos(toPlayerAngle) * e.speed;
                    e.vy = Math.sin(toPlayerAngle) * e.speed;
                } else if (e.type === 'tank') {
                    e.angle += dt * 1.2;
                    e.vx = Math.cos(toPlayerAngle) * e.speed;
                    e.vy = Math.sin(toPlayerAngle) * e.speed;
                } else if (e.type === 'shooter') {
                    e.angle = toPlayerAngle;
                    let moveDir = 0;
                    if (dToPlayer > 330) moveDir = 1;
                    else if (dToPlayer < 230) moveDir = -0.8;

                    const strafe = Math.sin(globalTime * 2 + i) * 0.7;
                    e.vx = (Math.cos(toPlayerAngle) * moveDir - Math.sin(toPlayerAngle) * strafe) * e.speed;
                    e.vy = (Math.sin(toPlayerAngle) * moveDir + Math.cos(toPlayerAngle) * strafe) * e.speed;

                    e.shootTimer -= dt;
                    if (e.shootTimer <= 0 && dToPlayer < 650) {
                        e.shootTimer = rand(1.8, 2.6);
                        sound.playEnemyShoot();
                        enemyBullets.push({
                            x: e.x + Math.cos(toPlayerAngle) * e.radius,
                            y: e.y + Math.sin(toPlayerAngle) * e.radius,
                            vx: Math.cos(toPlayerAngle) * 330,
                            vy: Math.sin(toPlayerAngle) * 330,
                            radius: 6, damage: 14, color: '#b829ff'
                        });
                    }
                } else if (e.type === 'shielder') {
                    // Поворачиваем щит и корпус на много медленнее
                    let diff = toPlayerAngle - e.shieldAngle;
                    while (diff > Math.PI) diff -= Math.PI * 2;
                    while (diff < -Math.PI) diff += Math.PI * 2;
                    const shieldTurnSpeed = 0.8; // рад/сек — очень медленный поворот
                    const maxStep = shieldTurnSpeed * dt;
                    if (Math.abs(diff) <= maxStep) {
                        e.shieldAngle = toPlayerAngle;
                    } else {
                        e.shieldAngle += Math.sign(diff) * maxStep;
                    }
                    e.angle = e.shieldAngle;

                    let moveDir = 0.55;
                    if (dToPlayer < 160) moveDir = -0.35;
                    else if (dToPlayer > 380) moveDir = 0.9;
                    e.vx = Math.cos(toPlayerAngle) * e.speed * moveDir;
                    e.vy = Math.sin(toPlayerAngle) * e.speed * moveDir;

                    e.shootTimer -= dt;
                    if (e.shootTimer <= 0 && dToPlayer < 420) {
                        e.shootTimer = rand(2.2, 3.0);
                        sound.playEnemyShoot();
                        for (const side of [-0.35, 0.35]) {
                            const a = e.shieldAngle + side;
                            enemyBullets.push({
                                x: e.x + Math.cos(a) * e.radius,
                                y: e.y + Math.sin(a) * e.radius,
                                vx: Math.cos(a) * 280,
                                vy: Math.sin(a) * 280,
                                radius: 5.5, damage: 12, color: '#38bdf8'
                            });
                        }
                    }
                } else if (e.type === 'boss') {
                    e.angle += dt * 1.5;
                    e.vx = Math.cos(toPlayerAngle) * e.speed;
                    e.vy = Math.sin(toPlayerAngle) * e.speed;

                    e.shootTimer -= dt;
                    if (e.shootTimer <= 0) {
                        e.shootTimer = 1.45;
                        sound.playEnemyShoot();
                        const shots = 8;
                        for (let s = 0; s < shots; s++) {
                            const a = e.angle + (s * Math.PI * 2) / shots;
                            enemyBullets.push({
                                x: e.x + Math.cos(a) * e.radius,
                                y: e.y + Math.sin(a) * e.radius,
                                vx: Math.cos(a) * 310,
                                vy: Math.sin(a) * 310,
                                radius: 7, damage: 18, color: '#ff2a2a'
                            });
                        }
                    }
                }

                for (let j = 0; j < enemies.length; j++) {
                    if (i === j) continue;
                    const other = enemies[j];
                    const d = dist(e.x, e.y, other.x, other.y);
                    const minSep = e.radius + other.radius + 4;
                    if (d > 0 && d < minSep) {
                        const push = (minSep - d) / minSep;
                        e.vx += ((e.x - other.x) / d) * push * 140;
                        e.vy += ((e.y - other.y) / d) * push * 140;
                    }
                }

                e.x += e.vx * dt;
                e.y += e.vy * dt;

                if (dist(e.x, e.y, player.x, player.y) < e.radius + player.radius - 2) {
                    hurtPlayer(e.type === 'boss' ? 25 : 15);
                }
            }

            // Вражеские пули
            for (let i = enemyBullets.length - 1; i >= 0; i--) {
                const eb = enemyBullets[i];
                eb.x += eb.vx * dt;
                eb.y += eb.vy * dt;

                if (eb.x < -30 || eb.x > width + 30 || eb.y < -30 || eb.y > height + 30) {
                    enemyBullets.splice(i, 1);
                    continue;
                }

                if (dist(eb.x, eb.y, player.x, player.y) < eb.radius + player.radius - 3) {
                    hurtPlayer(eb.damage);
                    spawnParticles(eb.x, eb.y, eb.color, 8, 40, 140, 3);
                    enemyBullets.splice(i, 1);
                }
            }

            // Кристаллы опыта
            for (let i = crystals.length - 1; i >= 0; i--) {
                const c = crystals[i];
                c.pulse += dt * 6;
                c.vx *= 0.92;
                c.vy *= 0.92;

                const d = dist(c.x, c.y, player.x, player.y);
                if (d < player.magnetRadius) {
                    const pullAngle = Math.atan2(player.y - c.y, player.x - c.x);
                    const pullSpeed = 580 * (1 - d / player.magnetRadius) + 220;
                    c.vx = Math.cos(pullAngle) * pullSpeed;
                    c.vy = Math.sin(pullAngle) * pullSpeed;
                }

                c.x += c.vx * dt;
                c.y += c.vy * dt;

                if (d < player.radius + c.size + 6) {
                    crystalsCollected++;
                    gainXp(c.xp);
                    score += Math.round(10 * combo);
                    sound.playPickup(combo);
                    crystals.splice(i, 1);
                }
            }

            updateVisualEffects(dt);

            hudSyncTimer += dt;
            const hudInterval = LOW_PERF_OPTIMIZATIONS ? 0.08 : 0.033;
            if (hudSyncTimer >= hudInterval) {
                hudSyncTimer = 0;
                updateHUD();
                renderRadar();
            }
        }

        function updateVisualEffects(dt) {
            for (let i = particles.length - 1; i >= 0; i--) {
                const p = particles[i];
                p.vx *= p.drag;
                p.vy *= p.drag;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.life -= dt;
                if (p.life <= 0) particles.splice(i, 1);
            }
            for (let i = shockwaves.length - 1; i >= 0; i--) {
                const s = shockwaves[i];
                s.life -= dt;
                const progress = 1 - Math.max(0, s.life / s.maxLife);
                s.radius = 8 + (s.maxRadius - 8) * (1 - Math.pow(1 - progress, 3));
                if (s.life <= 0) shockwaves.splice(i, 1);
            }
            for (let i = lightningArcs.length - 1; i >= 0; i--) {
                lightningArcs[i].life -= dt;
                if (lightningArcs[i].life <= 0) lightningArcs.splice(i, 1);
            }
            for (let i = floatingTexts.length - 1; i >= 0; i--) {
                const ft = floatingTexts[i];
                ft.y += ft.vy * dt;
                ft.vy *= 0.94;
                ft.life -= dt;
                if (ft.life <= 0) floatingTexts.splice(i, 1);
            }
        }

        function updateHUD() {
            if (!player) return;
            document.getElementById('hpText').textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
            document.getElementById('hpFill').style.width = `${(player.hp / player.maxHp) * 100}%`;

            document.getElementById('lvlText').textContent = `УРОВЕНЬ ${player.level}`;
            document.getElementById('xpText').textContent = `${Math.floor(player.xp)} / ${player.xpToNext} XP`;
            document.getElementById('xpFill').style.width = `${Math.min(100, (player.xp / player.xpToNext) * 100)}%`;

            document.getElementById('survivalTimer').textContent = formatTime(survivalSeconds);

            const dashRatio = player.dashLocked ? 0 : (player.dashCooldown > 0 ? 1 - (player.dashTimer / player.dashCooldown) : 1);
            document.getElementById('dashFill').style.width = `${Math.max(0, Math.min(100, dashRatio * 100))}%`;
            const dashTxt = document.getElementById('dashText');
            if (player.dashLocked) {
                dashTxt.textContent = 'БЛОК';
                dashTxt.style.color = 'var(--neon-red)';
            } else {
                dashTxt.textContent = player.dashTimer <= 0 ? 'ГОТОВ' : `${player.dashTimer.toFixed(1)}С`;
                dashTxt.style.color = player.dashTimer <= 0 ? 'var(--neon-green)' : 'var(--neon-yellow)';
            }

            const mobileDashBtn = document.getElementById('mobileDashBtn');
            if (mobileDashBtn) {
                mobileDashBtn.classList.toggle('cooldown', player.dashTimer > 0 || player.dashLocked);
                mobileDashBtn.textContent = player.dashLocked ? '⛔ БЛОК' : (player.dashTimer <= 0 ? '⚡ РЫВОК' : `${player.dashTimer.toFixed(1)}С`);
            }

            document.getElementById('scoreText').textContent = score.toLocaleString('ru-RU');
            document.getElementById('comboText').textContent = `x${combo.toFixed(1)}`;
            document.getElementById('comboTimerFill').style.width = `${Math.max(0, (comboTimer / MAX_COMBO_TIME) * 100)}%`;
        }

        function renderRadar() {
            if (!player) return;
            const rw = 112, rh = 112;
            const cx = rw / 2, cy = rh / 2;
            const radarRange = 950;

            radarCtx.clearRect(0, 0, rw, rh);

            radarCtx.strokeStyle = 'rgba(0, 243, 255, 0.2)';
            radarCtx.lineWidth = 1;
            radarCtx.beginPath();
            radarCtx.arc(cx, cy, 48, 0, Math.PI * 2);
            radarCtx.stroke();
            radarCtx.beginPath();
            radarCtx.arc(cx, cy, 24, 0, Math.PI * 2);
            radarCtx.stroke();

            for (const e of enemies) {
                const dx = (e.x - player.x) / radarRange;
                const dy = (e.y - player.y) / radarRange;
                const distNorm = Math.hypot(dx, dy);
                const clampedDist = Math.min(1, distNorm);
                const angle = Math.atan2(dy, dx);

                const rx = cx + Math.cos(angle) * clampedDist * 48;
                const ry = cy + Math.sin(angle) * clampedDist * 48;

                radarCtx.fillStyle = e.color;
                radarCtx.beginPath();
                radarCtx.arc(rx, ry, e.type === 'boss' ? 4.5 : 2.3, 0, Math.PI * 2);
                radarCtx.fill();
            }

            radarCtx.fillStyle = '#ffffff';
            radarCtx.beginPath();
            radarCtx.arc(cx, cy, 3, 0, Math.PI * 2);
            radarCtx.fill();
        }

        // --- 17. ОТРИСОВКА ГЛАВНОГО CANVAS ---
        function drawPolygon(x, y, radius, sides, rotation, color, fillAlpha = 0.18, lineWidth = 2.5, glow = 12) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(rotation);
            ctx.beginPath();
            for (let i = 0; i < sides; i++) {
                const a = (i * Math.PI * 2) / sides;
                const px = Math.cos(a) * radius;
                const py = Math.sin(a) * radius;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();

            ctx.fillStyle = color;
            ctx.globalAlpha = fillAlpha;
            ctx.fill();

            ctx.globalAlpha = 1;
            ctx.strokeStyle = color;
            ctx.lineWidth = lineWidth;
            if (!LOW_PERF_OPTIMIZATIONS && glow > 0) {
                ctx.shadowColor = color;
                ctx.shadowBlur = glow;
            }
            ctx.stroke();
            ctx.restore();
        }

        function drawGrid() {
            ctx.save();
            ctx.strokeStyle = 'rgba(0, 243, 255, 0.065)';
            ctx.lineWidth = 1;
            const step = 100;
            const offset = bgGridOffset % step;

            ctx.beginPath();
            for (let x = offset; x < width; x += step) {
                ctx.moveTo(x, 0);
                ctx.lineTo(x, height);
            }
            for (let y = offset; y < height; y += step) {
                ctx.moveTo(0, y);
                ctx.lineTo(width, y);
            }
            ctx.stroke();

            ctx.strokeStyle = 'rgba(0, 243, 255, 0.35)';
            ctx.lineWidth = 3;
            if (!LOW_PERF_OPTIMIZATIONS) {
                ctx.shadowColor = '#00f3ff';
                ctx.shadowBlur = 12;
            }
            ctx.strokeRect(2, 2, width - 4, height - 4);
            ctx.restore();
        }

        function render() {
            ctx.fillStyle = '#05060c';
            ctx.fillRect(0, 0, viewWidth, viewHeight);

            ctx.save();
            ctx.scale(arenaZoom, arenaZoom);
            if (shakeTime > 0 && shakeIntensity > 0) {
                ctx.translate(rand(-shakeIntensity, shakeIntensity), rand(-shakeIntensity, shakeIntensity));
            }

            drawGrid();

            if (gameState === STATE.MENU) {
                for (const de of demoEnemies) {
                    let sides = 4;
                    if (de.shape === 'triangle') sides = 3;
                    else if (de.shape === 'hexagon') sides = 6;
                    else if (de.shape === 'octagon') sides = 8;
                    drawPolygon(de.x, de.y, de.radius, sides, de.angle, de.color, 0.14, 2, 0);
                }
            }

            for (const s of shockwaves) {
                const alpha = Math.max(0, s.life / s.maxLife);
                ctx.save();
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
                ctx.strokeStyle = s.color;
                ctx.globalAlpha = alpha;
                ctx.lineWidth = s.width;
                ctx.stroke();
                ctx.restore();
            }

            for (const c of crystals) {
                const scale = 1 + Math.sin(c.pulse) * 0.2;
                drawPolygon(c.x, c.y, c.size * scale, 4, c.pulse * 0.5, '#00ff88', 0.45, 1.8, 0);
            }

            // Снаряды игрока: короткий хвостик + круглый шар без вытянутой «палки»
            for (const b of bullets) {
                if (b.trail.length > 0) {
                    const tailStart = b.trail[0];
                    const dTail = dist(tailStart.x, tailStart.y, b.x, b.y);
                    if (dTail > 1) {
                        const maxTailLen = Math.min(26, b.radius * 5.2);
                        const ratio = Math.min(1, maxTailLen / dTail);
                        const tx = b.x - (b.x - tailStart.x) * ratio;
                        const ty = b.y - (b.y - tailStart.y) * ratio;

                        ctx.save();
                        ctx.beginPath();
                        ctx.moveTo(tx, ty);
                        ctx.lineTo(b.x, b.y);
                        ctx.strokeStyle = b.color;
                        ctx.globalAlpha = 0.35;
                        ctx.lineWidth = b.radius * 1.1;
                        ctx.lineCap = 'round';
                        ctx.stroke();
                        ctx.restore();
                    }
                }

                ctx.save();
                ctx.beginPath();
                ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
                ctx.fillStyle = '#ffffff';
                if (!LOW_PERF_OPTIMIZATIONS) {
                    ctx.shadowColor = b.color;
                    ctx.shadowBlur = 10;
                }
                ctx.fill();
                ctx.restore();
            }

            for (const eb of enemyBullets) {
                ctx.save();
                ctx.beginPath();
                ctx.arc(eb.x, eb.y, eb.radius * (arenaZoom < 1 ? 1.15 : 1), 0, Math.PI * 2);
                ctx.fillStyle = eb.color;
                ctx.fill();
                ctx.beginPath();
                ctx.arc(eb.x, eb.y, eb.radius * 0.5, 0, Math.PI * 2);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                ctx.restore();
            }

            for (const e of enemies) {
                const drawColor = e.hitFlash > 0 ? '#ffffff' : e.color;
                let sides = 4;
                if (e.shape === 'triangle') sides = 3;
                else if (e.shape === 'diamond') sides = 4;
                else if (e.shape === 'hexagon') sides = 6;
                else if (e.shape === 'pentagon') sides = 5;
                else if (e.shape === 'octagon' || e.shape === 'boss') sides = 8;

                const glow = e.type === 'boss' ? 14 : 6;
                drawPolygon(e.x, e.y, e.radius, sides, e.angle, drawColor, 0.22, e.type === 'boss' ? 4 : 2.5, glow);

                if (e.type === 'boss' || e.type === 'tank') {
                    drawPolygon(e.x, e.y, e.radius * 0.52, 4, -e.angle * 1.5, drawColor, 0.35, 2, 0);
                }

                if (e.type === 'shielder' && e.shieldActive) {
                    ctx.save();
                    ctx.translate(e.x, e.y);
                    ctx.rotate(e.shieldAngle);
                    ctx.beginPath();
                    ctx.arc(0, 0, e.radius + 10, -1.05, 1.05);
                    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
                    ctx.lineWidth = 4;
                    if (!LOW_PERF_OPTIMIZATIONS) {
                        ctx.shadowColor = '#38bdf8';
                        ctx.shadowBlur = 10;
                    }
                    ctx.stroke();
                    ctx.beginPath();
                    ctx.arc(0, 0, e.radius + 6, -0.9, 0.9);
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
                    ctx.lineWidth = 2;
                    ctx.stroke();
                    ctx.restore();
                }

                if (e.hp < e.maxHp) {
                    const barW = e.radius * 2.1;
                    const barH = e.type === 'boss' ? 6 : 4;
                    const bx = e.x - barW / 2;
                    const by = e.y - e.radius - 12;

                    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
                    ctx.fillRect(bx, by, barW, barH);
                    ctx.fillStyle = e.color;
                    ctx.fillRect(bx, by, barW * Math.max(0, e.hp / e.maxHp), barH);
                }
            }

            for (const arc of lightningArcs) {
                ctx.save();
                ctx.strokeStyle = '#ffe600';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(arc.x1, arc.y1);
                const midX = (arc.x1 + arc.x2) / 2 + rand(-18, 18);
                const midY = (arc.y1 + arc.y2) / 2 + rand(-18, 18);
                ctx.lineTo(midX, midY);
                ctx.lineTo(arc.x2, arc.y2);
                ctx.stroke();
                ctx.restore();
            }

            if (player && (gameState === STATE.PLAYING || gameState === STATE.UPGRADE || gameState === STATE.PAUSED)) {
                for (const t of player.trail) {
                    drawPlayerShip(t.x, t.y, t.angle, player.color, false, t.alpha);
                }

                const blink = player.invulnTimer > 0 && Math.floor(globalTime * 24) % 2 === 0;
                if (!blink) {
                    drawPlayerShip(player.x, player.y, player.angle, player.color, true, 1);
                }

                if (player.drones > 0) {
                    const orbitR = 54;
                    for (let i = 0; i < player.drones; i++) {
                        const a = player.droneAngle + (i * Math.PI * 2) / player.drones;
                        const dx = player.x + Math.cos(a) * orbitR;
                        const dy = player.y + Math.sin(a) * orbitR;
                        drawPolygon(dx, dy, 8, 3, a * 2, '#00ff88', 0.5, 2, 0);
                    }
                }
            }

            for (const p of particles) {
                const alpha = Math.max(0, p.life / p.maxLife);
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }

            for (const ft of floatingTexts) {
                const alpha = Math.max(0, ft.life / ft.maxLife);
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.font = `700 ${ft.size}px var(--font-mono)`;
                ctx.fillStyle = ft.color;
                ctx.textAlign = 'center';
                ctx.fillText(ft.text, ft.x, ft.y);
                ctx.restore();
            }

            ctx.restore();
        }

        function drawPlayerShip(x, y, angle, color, isMain, alpha = 1) {
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(x, y);
            ctx.rotate(angle);

            ctx.beginPath();
            ctx.moveTo(20, 0);
            ctx.lineTo(-14, -13);
            ctx.lineTo(-8, 0);
            ctx.lineTo(-14, 13);
            ctx.closePath();

            ctx.fillStyle = color;
            ctx.globalAlpha = isMain ? 0.24 : alpha * 0.6;
            ctx.fill();

            ctx.globalAlpha = alpha;
            ctx.strokeStyle = color;
            ctx.lineWidth = 2.6;
            if (isMain && !LOW_PERF_OPTIMIZATIONS) {
                ctx.shadowColor = color;
                ctx.shadowBlur = 12;
            }
            ctx.stroke();

            if (isMain) {
                ctx.beginPath();
                ctx.arc(-2, 0, 4, 0, Math.PI * 2);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
            }

            ctx.restore();
        }

        // --- 18. СЕНСОРНЫЕ ДЖОЙСТИКИ (ЛЕВЫЙ - ХОДЬБА, ПРАВЫЙ - ПРИЦЕЛ И ОГОНЬ) ---
        const leftStickZone = document.getElementById('leftStickZone');
        const leftStickBase = document.getElementById('leftStickBase');
        const leftStickKnob = document.getElementById('leftStickKnob');

        const rightStickZone = document.getElementById('rightStickZone');
        const rightStickBase = document.getElementById('rightStickBase');
        const rightStickKnob = document.getElementById('rightStickKnob');

        function updateStickVisual(baseEl, knobEl, stickObj, clientX, clientY) {
            const rect = baseEl.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            const maxRadius = rect.width * 0.42;

            const rawDx = clientX - cx;
            const rawDy = clientY - cy;
            const distance = Math.hypot(rawDx, rawDy);
            const clampedDist = Math.min(distance, maxRadius);
            const angle = Math.atan2(rawDy, rawDx);

            const knobX = Math.cos(angle) * clampedDist;
            const knobY = Math.sin(angle) * clampedDist;

            knobEl.style.transform = `translate3d(${knobX}px, ${knobY}px, 0)`;

            const norm = maxRadius > 0 ? clampedDist / maxRadius : 0;
            stickObj.dx = Math.cos(angle) * norm;
            stickObj.dy = Math.sin(angle) * norm;
            stickObj.angle = angle;
        }

        function resetTouchSticks() {
            leftStick.active = false;
            leftStick.touchId = null;
            leftStick.dx = 0;
            leftStick.dy = 0;
            if (leftStickBase) leftStickBase.classList.remove('active');
            if (leftStickKnob) leftStickKnob.style.transform = 'translate3d(0, 0, 0)';

            rightStick.active = false;
            rightStick.touchId = null;
            rightStick.dx = 0;
            rightStick.dy = 0;
            if (rightStickBase) rightStickBase.classList.remove('active');
            if (rightStickKnob) rightStickKnob.style.transform = 'translate3d(0, 0, 0)';
        }

        leftStickZone.addEventListener('touchstart', (e) => {
            if (gameState !== STATE.PLAYING) return;
            e.preventDefault();
            sound.init();
            for (const t of e.changedTouches) {
                if (leftStick.touchId === null) {
                    leftStick.touchId = t.identifier;
                    leftStick.active = true;
                    leftStickBase.classList.add('active');
                    updateStickVisual(leftStickBase, leftStickKnob, leftStick, t.clientX, t.clientY);
                    break;
                }
            }
        }, { passive: false });

        leftStickZone.addEventListener('touchmove', (e) => {
            if (!leftStick.active) return;
            e.preventDefault();
            for (const t of e.changedTouches) {
                if (t.identifier === leftStick.touchId) {
                    updateStickVisual(leftStickBase, leftStickKnob, leftStick, t.clientX, t.clientY);
                    break;
                }
            }
        }, { passive: false });

        function endLeftTouch(e) {
            for (const t of e.changedTouches) {
                if (t.identifier === leftStick.touchId) {
                    leftStick.active = false;
                    leftStick.touchId = null;
                    leftStick.dx = 0;
                    leftStick.dy = 0;
                    leftStickBase.classList.remove('active');
                    leftStickKnob.style.transform = 'translate3d(0, 0, 0)';
                    break;
                }
            }
        }
        leftStickZone.addEventListener('touchend', endLeftTouch);
        leftStickZone.addEventListener('touchcancel', endLeftTouch);

        rightStickZone.addEventListener('touchstart', (e) => {
            if (gameState !== STATE.PLAYING) return;
            e.preventDefault();
            sound.init();
            for (const t of e.changedTouches) {
                if (rightStick.touchId === null) {
                    rightStick.touchId = t.identifier;
                    rightStick.active = true;
                    rightStickBase.classList.add('active');
                    updateStickVisual(rightStickBase, rightStickKnob, rightStick, t.clientX, t.clientY);
                    break;
                }
            }
        }, { passive: false });

        rightStickZone.addEventListener('touchmove', (e) => {
            if (!rightStick.active) return;
            e.preventDefault();
            for (const t of e.changedTouches) {
                if (t.identifier === rightStick.touchId) {
                    updateStickVisual(rightStickBase, rightStickKnob, rightStick, t.clientX, t.clientY);
                    break;
                }
            }
        }, { passive: false });

        function endRightTouch(e) {
            for (const t of e.changedTouches) {
                if (t.identifier === rightStick.touchId) {
                    rightStick.active = false;
                    rightStick.touchId = null;
                    rightStick.dx = 0;
                    rightStick.dy = 0;
                    rightStickBase.classList.remove('active');
                    rightStickKnob.style.transform = 'translate3d(0, 0, 0)';
                    break;
                }
            }
        }
        rightStickZone.addEventListener('touchend', endRightTouch);
        rightStickZone.addEventListener('touchcancel', endRightTouch);

        const mobileDashBtn = document.getElementById('mobileDashBtn');
        mobileDashBtn.addEventListener('touchstart', (e) => {
            e.preventDefault();
            sound.init();
            performDash();
        }, { passive: false });
        mobileDashBtn.addEventListener('click', (e) => {
            e.preventDefault();
            performDash();
        });

        // --- 19. ОБРАБОТЧИКИ СОБЫТИЙ ПК ---
        window.addEventListener('keydown', (e) => {
            keys[e.code] = true;

            if (e.code === 'Escape') {
                e.preventDefault();
                if (!document.getElementById('currentUpgradesScreen').classList.contains('hidden')) {
                    closeCurrentUpgradesScreen();
                } else if (gameState === STATE.PLAYING || gameState === STATE.PAUSED) {
                    togglePause();
                } else if (!document.getElementById('codexScreen').classList.contains('hidden') ||
                           !document.getElementById('settingsScreen').classList.contains('hidden')) {
                    hideAllOverlays();
                    document.getElementById('startScreen').classList.remove('hidden');
                }
            }

            if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
                if (gameState === STATE.PLAYING) {
                    e.preventDefault();
                    performDash();
                }
            }

            if (e.code === 'Enter' && gameState === STATE.GAMEOVER) {
                startGame();
            }
        });

        window.addEventListener('keyup', (e) => {
            keys[e.code] = false;
        });

        window.addEventListener('mousemove', (e) => {
            mouse.x = e.clientX / arenaZoom;
            mouse.y = e.clientY / arenaZoom;
        });

        window.addEventListener('mousedown', (e) => {
            if (isTouchDevice) return;
            if (e.button === 0) mouse.down = true;
            if (e.button === 2 && gameState === STATE.PLAYING) performDash();
        });

        window.addEventListener('mouseup', (e) => {
            if (e.button === 0) mouse.down = false;
        });

        canvas.addEventListener('contextmenu', (e) => e.preventDefault());

        document.getElementById('startBtn').addEventListener('click', startGame);

        document.getElementById('openCodexBtn').addEventListener('click', () => {
            hideAllOverlays();
            renderCodex('modules');
            document.getElementById('codexScreen').classList.remove('hidden');
        });

        document.getElementById('closeCodexBtn').addEventListener('click', () => {
            hideAllOverlays();
            document.getElementById('startScreen').classList.remove('hidden');
        });

        document.getElementById('tabModulesBtn').addEventListener('click', () => {
            document.getElementById('tabModulesBtn').classList.add('active');
            document.getElementById('tabEnemiesBtn').classList.remove('active');
            renderCodex('modules');
        });

        document.getElementById('tabEnemiesBtn').addEventListener('click', () => {
            document.getElementById('tabEnemiesBtn').classList.add('active');
            document.getElementById('tabModulesBtn').classList.remove('active');
            renderCodex('enemies');
        });

        function ensureFullscreenSettingRow() {
            const settingsScreen = document.getElementById('settingsScreen');
            if (!settingsScreen) return;
            let fsBtn = document.getElementById('settingsFullscreenToggle');
            if (!fsBtn) {
                const list = settingsScreen.querySelector('.settings-list');
                if (list) {
                    const row = document.createElement('div');
                    row.className = 'setting-row';
                    row.innerHTML = `
                        <label for="settingsFullscreenToggle">ПОЛНОЭКРАННЫЙ РЕЖИМ</label>
                        <button id="settingsFullscreenToggle" type="button" class="toggle-btn off">ВЫКЛ</button>
                    `;
                    list.appendChild(row);
                    fsBtn = document.getElementById('settingsFullscreenToggle');
                    fsBtn.addEventListener('click', () => {
                        sound.init();
                        toggleFullscreenMode(false);
                    });
                }
            }
            syncFullscreenUI();
        }

        function ensurePauseFullscreenRow() {
            const pauseScreen = document.getElementById('pauseScreen');
            if (!pauseScreen) return;
            let pFsBtn = document.getElementById('pauseFullscreenToggle');
            if (!pFsBtn) {
                const quickSettings = pauseScreen.querySelector('.pause-quick-settings');
                if (quickSettings) {
                    const row = document.createElement('div');
                    row.className = 'stat-line';
                    row.style.alignItems = 'center';
                    row.style.borderBottom = 'none';
                    row.innerHTML = `
                        <span>ПОЛНЫЙ ЭКРАН:</span>
                        <button id="pauseFullscreenToggle" type="button" class="toggle-btn off" style="padding: 2px 10px; font-size: 11px; min-width: 60px;">ВЫКЛ</button>
                    `;
                    quickSettings.appendChild(row);
                    pFsBtn = document.getElementById('pauseFullscreenToggle');
                    pFsBtn.addEventListener('click', () => {
                        sound.init();
                        toggleFullscreenMode(false);
                    });
                }
            }
        }

        function syncFullscreenUI() {
            const active = isFullscreenActive();
            document.body.classList.toggle('is-fullscreen', active);

            const mobileBtn = document.getElementById('mobileFullscreenBtn');
            if (mobileBtn) {
                mobileBtn.textContent = active ? '✕ ЭКРАН' : '⛶ ЭКРАН';
            }

            const settingsBtn = document.getElementById('settingsFullscreenToggle');
            if (settingsBtn) {
                settingsBtn.textContent = active ? 'ВКЛ' : 'ВЫКЛ';
                settingsBtn.classList.toggle('off', !active);
            }

            const pauseBtn = document.getElementById('pauseFullscreenToggle');
            if (pauseBtn) {
                pauseBtn.textContent = active ? 'ВКЛ' : 'ВЫКЛ';
                pauseBtn.classList.toggle('off', !active);
            }
        }

        document.getElementById('openSettingsBtn').addEventListener('click', () => {
            hideAllOverlays();
            ensureFullscreenSettingRow();
            syncSettingsUI();
            document.getElementById('settingsScreen').classList.remove('hidden');
        });

        document.getElementById('closeSettingsBtn').addEventListener('click', () => {
            saveSettings();
            hideAllOverlays();
            document.getElementById('startScreen').classList.remove('hidden');
        });

        document.getElementById('sfxVolumeSlider').addEventListener('input', (e) => {
            userSettings.sfxVolume = parseInt(e.target.value, 10) / 100;
            sound.updateVolume();
            syncSettingsUI();
            saveSettings();
        });

        document.getElementById('pauseSfxSlider').addEventListener('input', (e) => {
            userSettings.sfxVolume = parseInt(e.target.value, 10) / 100;
            sound.updateVolume();
            syncSettingsUI();
            saveSettings();
        });

        document.getElementById('shakeIntensitySlider').addEventListener('input', (e) => {
            userSettings.shakeMultiplier = parseInt(e.target.value, 10) / 100;
            syncSettingsUI();
            saveSettings();
        });

        function toggleLowPerf() {
            userSettings.lowPerfMode = !userSettings.lowPerfMode;
            applyPerfModeClass();
            resizeCanvas();
            syncSettingsUI();
            saveSettings();
        }
        document.getElementById('lowPerfToggle').addEventListener('click', toggleLowPerf);
        document.getElementById('pauseLowPerfToggle').addEventListener('click', toggleLowPerf);

        document.getElementById('pauseShakeToggle').addEventListener('click', () => {
            userSettings.shakeMultiplier = userSettings.shakeMultiplier > 0 ? 0 : 1.0;
            syncSettingsUI();
            saveSettings();
        });

        function toggleAutoFire() {
            userSettings.autoFire = !userSettings.autoFire;
            syncSettingsUI();
            saveSettings();
        }
        document.getElementById('autoFireToggle').addEventListener('click', toggleAutoFire);
        document.getElementById('pauseAutoFireToggle').addEventListener('click', toggleAutoFire);

        document.getElementById('damageNumbersToggle').addEventListener('click', () => {
            userSettings.showDamage = !userSettings.showDamage;
            syncSettingsUI();
            saveSettings();
        });

        document.getElementById('hudPauseBtn').addEventListener('click', togglePause);

        document.getElementById('hudSoundBtn').addEventListener('click', () => {
            sound.init();
            const isMuted = sound.toggleMute();
            document.getElementById('hudSoundBtn').textContent = isMuted ? '🔇' : '🔊';
        });

        document.getElementById('resumeBtn').addEventListener('click', resumeGame);
        document.getElementById('pauseRestartBtn').addEventListener('click', startGame);
        document.getElementById('pauseCurrentUpgradesBtn').addEventListener('click', openCurrentUpgradesScreen);
        document.getElementById('closeCurrentUpgradesBtn').addEventListener('click', closeCurrentUpgradesScreen);
        document.getElementById('pauseMainMenuBtn').addEventListener('click', returnToMainMenu);

        document.getElementById('restartBtn').addEventListener('click', startGame);
        document.getElementById('overMainMenuBtn').addEventListener('click', returnToMainMenu);

        renderShipSelector();
        updateCareerUI();
        syncSettingsUI();
        initDemoArena();

        let lastTime = performance.now();
        function gameLoop(now) {
            const dt = Math.min(0.05, (now - lastTime) / 1000);
            lastTime = now;

            update(dt);
            render();

            requestAnimationFrame(gameLoop);
        }

        document.addEventListener('DOMContentLoaded', () => {
            createMobileFullscreenButton();
            ensureFullscreenSettingRow();
        });

        window.onload = () => {
            createMobileFullscreenButton();
            ensureFullscreenSettingRow();
            resizeCanvas();
            requestAnimationFrame(gameLoop);
        };

        function createMobileFullscreenButton() {
            let btn = document.getElementById('mobileFullscreenBtn');
            if (!btn) {
                btn = document.createElement('button');
                btn.id = 'mobileFullscreenBtn';
                btn.type = 'button';
                btn.className = 'mobile-fullscreen-btn cyber-clip-sm';
                btn.textContent = '⛶ ЭКРАН';

                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    sound.init();
                    toggleFullscreenMode(true);
                });

                document.addEventListener('fullscreenchange', syncFullscreenUI);
                document.addEventListener('webkitfullscreenchange', syncFullscreenUI);
            }

            const hudTopLeft = document.querySelector('.hud-top-left');
            if (hudTopLeft && hudTopLeft.parentNode) {
                if (btn.parentNode !== hudTopLeft.parentNode || btn.previousElementSibling !== hudTopLeft) {
                    hudTopLeft.insertAdjacentElement('afterend', btn);
                }
            } else if (!btn.parentNode) {
                document.body.appendChild(btn);
            }
            syncFullscreenUI();
        }

        createMobileFullscreenButton();