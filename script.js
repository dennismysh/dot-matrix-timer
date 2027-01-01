// Dot fonts for the Number view: each glyph is its rows read left to right, 1 for a lit dot
const DIGITS_5X7 = {
    width: 5,
    height: 7,
    glyphs: {
        0: '01110100011001110101110011000101110',
        1: '00100011000010000100001000010001110',
        2: '01110100010000100010001000100011111',
        3: '11111000100010000010000011000101110',
        4: '00010001100101010010111110001000010',
        5: '11111100001111000001000011000101110',
        6: '00110010001000011110100011000101110',
        7: '11111000010001000100010000100001000',
        8: '01110100011000101110100011000101110',
        9: '01110100011000101111000010001001100',
        '%': '11000110010001000100010001001100011'
    }
};
const DIGITS_3X5 = {
    width: 3,
    height: 5,
    glyphs: {
        0: '111101101101111',
        1: '010110010010111',
        2: '111001111100111',
        3: '111001111001111',
        4: '101101111001001',
        5: '111100111001111',
        6: '111100111101111',
        7: '111001001001001',
        8: '111101111101111',
        9: '111101111001111'
    }
};

class DotMatrixTimer {
    constructor() {
        this.intervalId = null;
        
        this.monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                           'July', 'August', 'September', 'October', 'November', 'December'];
        this.weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

        // Views: number (digits drawn in dots), calendar (whole year), zoom (one scale at a time)
        this.views = ['number', 'calendar', 'zoom'];
        this.view = 'number';
        this.showElapsed = false; // The countdown line flips between time left and time gone
        this.pickedDay = null;    // Calendar day under the finger, as an index into the year
        this.zoomPath = [];       // Opened spans, outermost first: month, day, hour, minute
        this.numberMode = 0;      // 0 days left, 1 days gone, 2 percent

        // Neon color themes
        this.neonColors = [
            { name: 'Electric Blue', bg: '#001eff', glow: '#00aaff', accent: '#0066ff', onLit: '#ffffff' },
            { name: 'Gradient Pulse', bg: '#d946ef', glow: '#e879f9', accent: '#22d3ee', gradient: true, now: '#ffffff' },
            { name: 'Nebula', bg: '#ff2d8a', glow: '#ff66b8', accent: '#9945ff' },
            { name: 'Electric Purple', bg: '#bf00ff', glow: '#ff66ff', accent: '#9933ff' },
            { name: 'Cyan', bg: '#00ffff', glow: '#66ffff', accent: '#00cccc' },
            { name: 'Magenta', bg: '#ff00ff', glow: '#ff66ff', accent: '#ff00cc' },
            { name: 'Yellow', bg: '#ffff00', glow: '#ffff66', accent: '#cccc00', now: '#22d3ee' },
            { name: 'Orange', bg: '#ff9900', glow: '#ffcc00', accent: '#ff6600', now: '#22d3ee' },
            { name: 'Red', bg: '#ff0000', glow: '#ff3333', accent: '#cc0000', now: '#22d3ee' },
            { name: 'White', bg: '#ffffff', glow: '#ffffff', accent: '#cccccc' },
            { name: 'Ice Blue', bg: '#00ccff', glow: '#66ffff', accent: '#0099ff' },
            { name: 'Neon Green', bg: '#00ff41', glow: '#66ff66', accent: '#00cc33' } // Current
        ];
        
        this.currentTheme = 11; // Start with Neon Green (index 11)

        // Font options
        this.fonts = [
            { name: 'Courier New', family: "'Courier New', monospace" },
            { name: 'Pixel Square', family: "'GeistPixel Square', monospace" },
            { name: 'Pixel Grid', family: "'GeistPixel Grid', monospace" },
            { name: 'Pixel Circle', family: "'GeistPixel Circle', monospace" },
            { name: 'Pixel Triangle', family: "'GeistPixel Triangle', monospace" },
            { name: 'Pixel Line', family: "'GeistPixel Line', monospace" },
        ];
        this.currentFont = 0; // Start with Courier New

        // Gradient pulse animation state
        this.gradientAnimationId = null;
        this.gradientTime = 0;
        this.lastGradientFrame = 0;
        this.GRADIENT_FPS = 24;
        this.GRADIENT_CYCLE_SECONDS = 10;
        // Gradient stops: magenta → hot pink → rose → amber → yellow → lime → emerald → teal → cyan
        this.gradientStops = [
            [217, 70, 239],
            [236, 72, 153],
            [251, 113, 133],
            [251, 146, 60],
            [250, 204, 21],
            [132, 204, 22],
            [52, 211, 153],
            [45, 212, 191],
            [34, 211, 238]
        ];

        this.init();
    }

    init() {
        this.loadSavedTheme();
        this.buildClockDots();
        this.bindViews();
        this.updateTimer(); // Also sets the year and builds the year's dots
        this.setView(localStorage.getItem('timerView'));
        this.startTimer();
        this.createColorPicker();
    }

    // Point the whole display at a year. Runs on load and again when the year rolls over.
    setYear(year) {
        this.year = year;
        this.yearStart = Date.UTC(year, 0, 1);
        this.yearEnd = Date.UTC(year + 1, 0, 1);

        // Day 0 of the next month is the last day of this one, so leap years just work
        this.monthDays = this.monthNames.map((_, i) => new Date(year, i + 1, 0).getDate());
        this.daysInYear = this.monthDays.reduce((sum, days) => sum + days, 0);

        document.title = `${year} Progress`;
        this.pickedDay = null;
        this.buildCalendar();
        this.buildDots('numberMatrix', this.daysInYear);
        this.openZoom([]);
    }

    // Local wall-clock time as if it were UTC, where every day is exactly 24 hours.
    // Without this, daylight saving time would put the day counts an hour off.
    wallClockMs(date) {
        return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(),
                        date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds());
    }

    loadSavedTheme() {
        const savedTheme = localStorage.getItem('timerTheme');
        if (savedTheme !== null) {
            this.currentTheme = parseInt(savedTheme);
        }
        this.applyTheme(this.currentTheme);

        const savedFont = localStorage.getItem('timerFont');
        if (savedFont !== null) {
            this.currentFont = parseInt(savedFont);
        }
        this.applyFont(this.currentFont);
    }

    applyFont(fontIndex) {
        const font = this.fonts[fontIndex];
        if (!font) return;

        document.documentElement.style.setProperty('--font-primary', font.family);
        this.currentFont = fontIndex;
        localStorage.setItem('timerFont', fontIndex);

        // Toggle pixel font rendering class
        if (font.family.includes('GeistPixel')) {
            document.documentElement.classList.add('geist-pixel-active');
        } else {
            document.documentElement.classList.remove('geist-pixel-active');
        }

        // Update font picker active state if visible
        const fontSwatches = document.querySelectorAll('.font-swatch');
        fontSwatches.forEach((swatch, index) => {
            if (index === this.currentFont) {
                swatch.classList.add('active');
            } else {
                swatch.classList.remove('active');
            }
        });
    }

    interpolateGradient(progress) {
        const stops = this.gradientStops;
        const numSegments = stops.length - 1;
        const scaled = progress * numSegments;
        const i = Math.min(Math.floor(scaled), numSegments - 1);
        const t = scaled - i;
        return [
            Math.round(stops[i][0] + (stops[i + 1][0] - stops[i][0]) * t),
            Math.round(stops[i][1] + (stops[i + 1][1] - stops[i][1]) * t),
            Math.round(stops[i][2] + (stops[i + 1][2] - stops[i][2]) * t)
        ];
    }

    rgbToHex(r, g, b) {
        return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
    }

    lightenColor(r, g, b, amount) {
        return [
            Math.min(255, r + Math.round((255 - r) * amount)),
            Math.min(255, g + Math.round((255 - g) * amount)),
            Math.min(255, b + Math.round((255 - b) * amount))
        ];
    }

    startGradientPulse() {
        const frameInterval = 1000 / this.GRADIENT_FPS;
        const timeStep = 1 / (this.GRADIENT_CYCLE_SECONDS * this.GRADIENT_FPS);

        const animate = (timestamp) => {
            if (timestamp - this.lastGradientFrame >= frameInterval) {
                this.lastGradientFrame = timestamp;

                this.gradientTime += timeStep;
                if (this.gradientTime >= 1) this.gradientTime -= 1;

                // Smooth sine easing: eases at both ends, natural breathing rhythm
                const progress = (-Math.cos(this.gradientTime * Math.PI * 2) + 1) / 2;

                const [r, g, b] = this.interpolateGradient(progress);
                const bg = this.rgbToHex(r, g, b);
                const [gr, gg, gb] = this.lightenColor(r, g, b, 0.35);
                const glow = this.rgbToHex(gr, gg, gb);
                const [ar, ag, ab] = this.lightenColor(r, g, b, 0.15);
                const accent = this.rgbToHex(ar, ag, ab);

                document.documentElement.style.setProperty('--neon-bg', bg);
                document.documentElement.style.setProperty('--neon-glow', glow);
                document.documentElement.style.setProperty('--neon-accent', accent);
            }

            this.gradientAnimationId = requestAnimationFrame(animate);
        };

        this.gradientAnimationId = requestAnimationFrame(animate);
    }

    stopGradientPulse() {
        if (this.gradientAnimationId) {
            cancelAnimationFrame(this.gradientAnimationId);
            this.gradientAnimationId = null;
        }
    }

    applyTheme(themeIndex) {
        this.stopGradientPulse();

        const theme = this.neonColors[themeIndex];
        if (!theme) return;

        // Apply theme colors
        document.documentElement.style.setProperty('--neon-bg', theme.bg);
        document.documentElement.style.setProperty('--neon-glow', theme.glow);
        document.documentElement.style.setProperty('--neon-accent', theme.accent);
        document.documentElement.style.setProperty('--neon-text', '#ffffff');
        // The "now" dot must stand out from the theme, and labels must read on lit dots
        document.documentElement.style.setProperty('--now', theme.now || '#ff7a3d');
        document.documentElement.style.setProperty('--on-lit', theme.onLit || '#0a0a0a');

        if (theme.gradient) {
            this.startGradientPulse();
        }

        this.currentTheme = themeIndex;
        localStorage.setItem('timerTheme', themeIndex);

        // Update color picker active state if visible
        if (document.getElementById('colorPicker')) {
            const swatches = document.querySelectorAll('.color-swatch');
            swatches.forEach((swatch, index) => {
                if (index === this.currentTheme) {
                    swatch.classList.add('active');
                } else {
                    swatch.classList.remove('active');
                }
            });
            // Update the active theme text
            const currentThemeEl = document.querySelector('.current-theme');
            if (currentThemeEl) {
                currentThemeEl.textContent = `Active: ${theme.name}`;
            }
        }
    }

    // ---- Dots ----

    buildDots(containerId, count) {
        document.getElementById(containerId).innerHTML = '<i class="dot"></i>'.repeat(count);
    }

    // Light a dot whose span [start, end) has passed, and mark the one in progress
    markDot(dot, start, end, now) {
        dot.classList.toggle('lit', end <= now);
        dot.classList.toggle('now', start <= now && now < end);
    }

    // Hours, minutes and seconds never change size, so these are built once
    buildClockDots() {
        document.getElementById('clockRows').innerHTML =
            [['Hours', 24, 24], ['Minutes', 60, 30], ['Seconds', 60, 30]].map(([label, count, cols]) => `
                <div class="clock-row">
                    <span>${label}</span>
                    <div style="grid-template-columns: repeat(${cols}, minmax(0, 1fr))">${'<i class="dot"></i>'.repeat(count)}</div>
                    <b></b>
                </div>`).join('');
        this.buildDots('numberHours', 24);
        this.buildDots('numberMinutes', 60);
        this.buildDots('numberSeconds', 60);
    }

    // ---- Switching views ----

    bindViews() {
        document.querySelector('.view-tabs').addEventListener('click', (e) => {
            if (e.target.dataset.view) this.setView(e.target.dataset.view);
        });
        document.getElementById('countdown').addEventListener('click', () => {
            this.showElapsed = !this.showElapsed;
            this.updateTimer();
        });
        document.getElementById('numberMatrix').addEventListener('click', () => {
            this.numberMode = (this.numberMode + 1) % 3;
            this.updateTimer();
        });
        this.bindCalendar();
        this.bindZoom();
    }

    setView(view) {
        this.view = this.views.includes(view) ? view : 'number';
        localStorage.setItem('timerView', this.view);
        this.views.forEach(name => {
            document.getElementById(`${name}View`).hidden = name !== this.view;
        });
        document.querySelectorAll('.view-tabs button').forEach(button => {
            button.setAttribute('aria-pressed', button.dataset.view === this.view);
        });
        this.updateTimer();
    }

    updateTimer() {
        const date = new Date();
        if (date.getFullYear() !== this.year) {
            this.setYear(date.getFullYear());
        }

        const now = this.wallClockMs(date);
        if (this.view === 'calendar') this.updateCalendar(now);
        else if (this.view === 'zoom') this.updateZoom(now);
        else this.updateNumber(now);
    }

    updateSummary(title, caption, countdown) {
        document.getElementById('summaryTitle').textContent = title;
        document.getElementById('summaryCaption').textContent = caption;
        document.getElementById('countdown').textContent = countdown;
    }

    yearPercent(now) {
        return (now - this.yearStart) / (this.yearEnd - this.yearStart) * 100;
    }

    // Time left in the year, or time gone once the line has been tapped
    yearCountdown(now) {
        // Count whole seconds from the start, so that left and gone always add up to the year
        const gone = Math.floor((now - this.yearStart) / 1000);
        const total = (this.yearEnd - this.yearStart) / 1000;
        const seconds = this.showElapsed ? gone : total - gone;
        const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
            .map(n => this.pad(n)).join(':');
        return `${Math.floor(seconds / 86400)}d ${clock} ${this.showElapsed ? 'gone' : 'left'}`;
    }

    pad(n) {
        return String(n).padStart(2, '0');
    }

    plural(n, unit) {
        return `${n} ${unit}${n === 1 ? '' : 's'}`;
    }

    // ---- Calendar: one row of dots per month ----

    buildCalendar() {
        const grid = document.getElementById('calendarMatrix');
        grid.replaceChildren();
        this.dayDots = [];

        this.monthDays.forEach((days, month) => {
            const label = document.createElement('span');
            label.textContent = this.monthNames[month].slice(0, 3);
            grid.append(label);

            for (let day = 1; day <= 31; day++) {
                const dot = document.createElement('i'); // Stays an empty cell past the month's end
                if (day <= days) {
                    const weekday = new Date(Date.UTC(this.year, month, day)).getUTCDay();
                    dot.className = weekday % 6 === 0 ? 'dot weekend' : 'dot';
                    this.dayDots.push(dot);
                }
                grid.append(dot);
            }
        });
    }

    bindCalendar() {
        const grid = document.getElementById('calendarMatrix');

        // Dots are too small to tap one by one, so read the nearest one to the finger
        const pickNearest = (e) => {
            let nearest = null;
            let best = 30;
            this.dayDots.forEach((dot, index) => {
                const box = dot.getBoundingClientRect();
                const distance = Math.hypot(box.x + box.width / 2 - e.clientX, box.y + box.height / 2 - e.clientY);
                if (distance < best) {
                    best = distance;
                    nearest = index;
                }
            });
            if (nearest !== null && nearest !== this.pickedDay) {
                this.pickedDay = nearest;
                this.updateTimer();
            }
        };
        const clear = () => {
            this.pickedDay = null;
            this.updateTimer();
        };

        grid.addEventListener('pointerdown', pickNearest);
        grid.addEventListener('pointermove', pickNearest);
        grid.addEventListener('pointerleave', (e) => {
            if (e.pointerType === 'mouse') clear();
        });
        // Tapping anywhere else returns to today
        document.addEventListener('pointerdown', (e) => {
            if (this.pickedDay !== null && !grid.contains(e.target)) clear();
        });
        grid.addEventListener('keydown', (e) => {
            const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -30, ArrowDown: 30 }[e.key];
            if (!step) return;
            e.preventDefault();
            e.stopPropagation(); // Elsewhere, the arrows switch themes
            const from = this.pickedDay ?? this.dayIndex(this.wallClockMs(new Date()));
            this.pickedDay = Math.max(0, Math.min(this.daysInYear - 1, from + step));
            this.updateTimer();
        });
        grid.addEventListener('blur', clear);
    }

    dayIndex(now) {
        return Math.floor((now - this.yearStart) / 86400000);
    }

    updateCalendar(now) {
        const today = this.dayIndex(now);
        const date = new Date(now);
        this.updateSummary(`${this.yearPercent(now).toFixed(1)}%`, `of ${this.year} gone`, this.yearCountdown(now));

        this.dayDots.forEach((dot, index) => {
            this.markDot(dot, index, index + 1, today);
            dot.classList.toggle('picked', index === this.pickedDay);
        });
        document.querySelectorAll('#calendarMatrix span').forEach((label, month) => {
            label.classList.toggle('current', month === date.getUTCMonth());
        });

        const index = this.pickedDay ?? today;
        const day = new Date(this.yearStart + index * 86400000);
        const offset = index - today;
        const when = offset === 0 ? 'today' : `${this.plural(Math.abs(offset), 'day')} ${offset < 0 ? 'ago' : 'away'}`;
        const readout = `${this.weekdays[day.getUTCDay()]} ${day.getUTCDate()} ${this.monthNames[day.getUTCMonth()].slice(0, 3)} · day ${index + 1} · ${when}`;
        const readoutEl = document.getElementById('dayReadout');
        if (readoutEl.textContent !== readout) readoutEl.textContent = readout;

        const values = [date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()];
        document.querySelectorAll('.clock-row').forEach((row, i) => {
            row.querySelectorAll('.dot').forEach((dot, n) => this.markDot(dot, n, n + 1, values[i]));
            row.querySelector('b').textContent = this.pad(values[i]);
        });
    }

    // ---- Zoom: every dot opens into a smaller grid ----

    // The spans inside a span, as { start, end, name, label }. Depth 0 is the year.
    zoomChildren(depth, span) {
        if (depth === 0) {
            return this.monthNames.map((name, month) => ({
                start: Date.UTC(this.year, month, 1),
                end: Date.UTC(this.year, month + 1, 1),
                name,
                label: name.slice(0, 3)
            }));
        }

        const size = [0, 86400000, 3600000, 60000, 1000][depth];
        const children = [];
        for (let start = span.start; start < span.end; start += size) {
            const date = new Date(start);
            const [name, label] = [
                null,
                [`${this.weekdays[date.getUTCDay()]} ${date.getUTCDate()}`, date.getUTCDate()],
                [`${this.pad(date.getUTCHours())}:00`, date.getUTCHours()],
                [`${this.pad(date.getUTCHours())}:${this.pad(date.getUTCMinutes())}`, date.getUTCMinutes()],
                [`Second ${date.getUTCSeconds()}`, date.getUTCSeconds()]
            ][depth];
            children.push({ start, end: start + size, name, label });
        }
        return children;
    }

    zoomSpan() {
        return this.zoomPath[this.zoomPath.length - 1] ||
            { start: this.yearStart, end: this.yearEnd, name: String(this.year) };
    }

    openZoom(path, animation = '', origin = '50% 50%') {
        this.zoomPath = path;
        const depth = path.length;
        const span = this.zoomSpan();
        const now = this.wallClockMs(new Date());
        // A grid opened on the present keeps following it
        this.zoomFollows = span.start <= now && now < span.end;
        this.zoomSpans = this.zoomChildren(depth, span);

        const grid = document.getElementById('zoomMatrix');
        grid.style.gridTemplateColumns = `repeat(${[4, 7, 6, 10, 10][depth]}, minmax(0, 1fr))`;
        // Line days up under their weekdays, weeks starting on Monday
        const blanks = depth === 1 ? (new Date(span.start).getUTCDay() + 6) % 7 : 0;
        grid.innerHTML = '<i></i>'.repeat(blanks) + this.zoomSpans.map((child, index) =>
            `<button class="dot" data-index="${index}" aria-label="${child.name}"${depth === 4 ? ' disabled' : ''}>${child.label}</button>`
        ).join('');

        // Restart the animation from the tapped dot
        grid.style.transformOrigin = origin;
        grid.classList.remove('zoom-in', 'zoom-out');
        void grid.offsetWidth;
        if (animation) grid.classList.add(animation);

        document.getElementById('zoomTrail').innerHTML = [String(this.year), ...path.map(step => step.name)]
            .map((name, index) => `<button data-depth="${index}"${index === depth ? ' aria-current="true"' : ''}>${name}</button>`)
            .join('');
    }

    bindZoom() {
        const grid = document.getElementById('zoomMatrix');
        grid.addEventListener('click', (e) => {
            const dot = e.target.closest('button');
            if (!dot) return;
            const box = dot.getBoundingClientRect();
            const area = grid.getBoundingClientRect();
            const origin = `${box.x + box.width / 2 - area.x}px ${box.y + box.height / 2 - area.y}px`;
            this.openZoom([...this.zoomPath, this.zoomSpans[dot.dataset.index]], 'zoom-in', origin);
            this.updateTimer();
        });
        document.getElementById('zoomTrail').addEventListener('click', (e) => {
            const step = e.target.closest('button');
            if (!step || Number(step.dataset.depth) >= this.zoomPath.length) return;
            this.openZoom(this.zoomPath.slice(0, Number(step.dataset.depth)), 'zoom-out');
            this.updateTimer();
        });
    }

    updateZoom(now) {
        const depth = this.zoomPath.length;
        if (this.zoomFollows && now >= this.zoomSpan().end) {
            const path = [];
            let span = null;
            for (let level = 0; level < depth; level++) {
                span = this.zoomChildren(level, span).find(child => child.start <= now && now < child.end);
                path.push(span);
            }
            this.openZoom(path);
        }

        const span = this.zoomSpan();
        const unit = ['month', 'day', 'hour', 'minute', 'second'][depth];
        const gone = Math.max(0, Math.min(1, (now - span.start) / (span.end - span.start)));
        const passed = this.zoomSpans.filter(child => child.end <= now).length;
        const ahead = this.zoomSpans.filter(child => child.start > now).length;
        this.updateSummary(
            `${(gone * 100).toFixed(depth === 0 ? 1 : 0)}%`,
            `of ${span.name} gone`,
            this.showElapsed ? `${this.plural(passed, `full ${unit}`)} gone` : `${this.plural(ahead, `full ${unit}`)} left`
        );

        document.querySelectorAll('#zoomMatrix .dot').forEach((dot, index) => {
            this.markDot(dot, this.zoomSpans[index].start, this.zoomSpans[index].end, now);
        });
        document.getElementById('zoomHint').textContent =
            depth < 4 ? `Tap a dot to open that ${unit}` : 'Tap a name above to zoom back out';
    }

    // ---- Number: the dots spell the digits ----

    // Indexes of the dots that draw the text, centered in a cols x rows grid
    spell(text, font, cols, rows) {
        const { width, height, glyphs } = font;
        const left = Math.floor((cols - (text.length * (width + 1) - 1)) / 2);
        const top = Math.floor((rows - height) / 2);
        const indexes = new Set();
        [...text].forEach((char, position) => {
            [...glyphs[char]].forEach((bit, i) => {
                if (bit === '1') {
                    indexes.add((top + Math.floor(i / width)) * cols + left + position * (width + 1) + i % width);
                }
            });
        });
        return indexes;
    }

    drawNumber(containerId, value, digits = new Set()) {
        [...document.getElementById(containerId).children].forEach((dot, index) => {
            dot.classList.toggle('digit', digits.has(index));
            this.markDot(dot, index, index + 1, value);
        });
    }

    updateNumber(now) {
        const date = new Date(now);
        const today = this.dayIndex(now);
        // Floored like the countdown, so the two always agree
        const left = Math.floor((this.yearEnd - Math.floor(now / 1000) * 1000) / 86400000);
        const [text, caption] = [
            [String(left), `full ${left === 1 ? 'day' : 'days'} left in ${this.year}`],
            [String(today), `full ${today === 1 ? 'day' : 'days'} gone in ${this.year}`],
            [`${Math.floor(this.yearPercent(now))}%`, `of ${this.year} gone`]
        ][this.numberMode];

        this.updateSummary(String(this.year), this.showElapsed ? 'time gone' : 'time left', this.yearCountdown(now).replace(/ \w+$/, ''));
        this.drawNumber('numberMatrix', today, this.spell(text, DIGITS_5X7, 23, 16));
        document.getElementById('numberMatrix').setAttribute('aria-label', `${text} ${caption}. Change the number shown.`);
        document.getElementById('numberCaption').textContent = caption;

        const [hours, minutes, seconds] = [date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()];
        this.drawNumber('numberHours', hours);
        document.getElementById('hoursCaption').textContent = `${this.plural(hours, 'hour')} into the day`;
        this.drawNumber('numberMinutes', minutes, this.spell(this.pad(minutes), DIGITS_3X5, 12, 5));
        this.drawNumber('numberSeconds', seconds, this.spell(this.pad(seconds), DIGITS_3X5, 12, 5));
    }


    createColorPicker() {
        const header = document.querySelector('header');
        
        // Create color picker button
        const colorPickerBtn = document.createElement('button');
        colorPickerBtn.className = 'color-picker-btn';
        colorPickerBtn.innerHTML = '🎨';
        colorPickerBtn.title = 'Choose Color Theme';
        colorPickerBtn.setAttribute('aria-label', 'Choose color theme and font');
        colorPickerBtn.onclick = () => this.toggleColorPicker();
        
        header.appendChild(colorPickerBtn);
    }

    toggleColorPicker() {
        const existingPicker = document.getElementById('colorPicker');
        if (existingPicker) {
            existingPicker.remove();
        } else {
            this.showColorPicker();
        }
    }

    showColorPicker() {
        const picker = document.createElement('div');
        picker.id = 'colorPicker';
        picker.className = 'color-picker';
        picker.innerHTML = `
            <div class="color-picker-header">
                <h3>Theme Options</h3>
                <button class="close-btn" onclick="document.getElementById('colorPicker').remove()">✕</button>
            </div>
            <div class="color-grid">
                ${this.neonColors.map((color, index) => {
                    const gradientCSS = this.gradientStops.map(function(s) { return 'rgb(' + s[0] + ',' + s[1] + ',' + s[2] + ')'; }).join(', ');
                    const previewStyle = color.gradient
                        ? 'style="background: linear-gradient(135deg, ' + gradientCSS + ');"'
                        : '';
                    return `
                    <div class="color-swatch ${index === this.currentTheme ? 'active' : ''}"
                         onclick="window.timer.applyTheme(${index})"
                         style="--swatch-bg: ${color.bg}; --swatch-glow: ${color.gradient ? 'var(--neon-glow)' : color.glow};"
                         title="${color.name}">
                        <div class="swatch-preview" ${previewStyle}></div>
                        <div class="swatch-name">${color.name}</div>
                    </div>`;
                }).join('')}
            </div>
            <div class="font-section-label">Font</div>
            <div class="font-grid">
                ${this.fonts.map((font, index) => `
                    <div class="font-swatch ${index === this.currentFont ? 'active' : ''}"
                         onclick="window.timer.applyFont(${index})"
                         title="${font.name}">
                        <div class="font-preview" style="font-family: ${font.family}">${this.year}</div>
                        <div class="font-name">${font.name}</div>
                    </div>
                `).join('')}
            </div>
            <div class="color-controls">
                <div class="current-theme">Active: ${this.neonColors[this.currentTheme].name}</div>
            </div>
        `;

        document.body.appendChild(picker);
    }

    startTimer() {
        // Update every second for smooth animations
        this.intervalId = setInterval(() => {
            this.updateTimer();
        }, 1000);
    }

    stopTimer() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }
}

// Initialize the timer when the page loads
document.addEventListener('DOMContentLoaded', () => {
    window.timer = new DotMatrixTimer();
    
    // Add keyboard controls
    document.addEventListener('keydown', (e) => {
        if (e.key === ' ') {
            if (e.target.closest('button')) return; // Space presses a focused button
            e.preventDefault();
            document.body.classList.toggle('minimal-mode');
        } else if (e.key === 'r' || e.key === 'R') {
            // Reset animation
            location.reload();
        } else if (e.key === 'ArrowLeft') {
            // Previous color
            e.preventDefault();
            const timer = window.timer;
            const prevTheme = (timer.currentTheme - 1 + timer.neonColors.length) % timer.neonColors.length;
            timer.applyTheme(prevTheme);
        } else if (e.key === 'ArrowRight') {
            // Next color
            e.preventDefault();
            const timer = window.timer;
            const nextTheme = (timer.currentTheme + 1) % timer.neonColors.length;
            timer.applyTheme(nextTheme);
        } else if (e.key === 'Escape') {
            // Close color picker
            const picker = document.getElementById('colorPicker');
            if (picker) picker.remove();
        }
    });
    
    // Add fullscreen toggle
    document.addEventListener('dblclick', (e) => {
        // Quick taps on dots and buttons are not a request for fullscreen
        if (e.target.closest('button, #calendarMatrix, #colorPicker')) return;
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
        } else {
            document.exitFullscreen();
        }
    });
});
