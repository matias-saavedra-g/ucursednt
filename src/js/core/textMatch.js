// textMatch.js - Normalizador y puntaje de coincidencias de texto, sin tildes ni mayúsculas
// ("dias" = "Días", "ensenanza" = "Enseñanza"). Funciones puras, sin DOM: lo usan la paleta de
// comandos y se puede reutilizar en otras búsquedas (ver docs/ARCHITECTURE.md, UcursedntMatch).
//
// Niveles de puntaje de un término (0 a 100):
//   100 exacto · 90 prefijo · 75 inicio de palabra · 60 iniciales ("mdo" → Material DOcente)
//   45 subcadena (desde 4 letras) · 20 a 35 letras en orden con saltos chicos ("clses" → clases,
//   "matrial" → material; solo en etiquetas cortas: en textos largos casi todo coincidiría así)
// Una consulta con varias palabras exige que todas coincidan (AND). matchWords es la variante
// estricta para filtrar textos largos (posts, filas): cada término debe empezar una palabra.

(function() {
    'use strict';

    if (window.UcursedntMatch) return;

    const COMBINING = /[̀-ͯ]/g;
    const LETTER = /\p{L}/u;
    const DIGIT = /\p{N}/u;

    const TIER = { exact: 100, prefix: 90, wordPrefix: 75, initials: 60, substring: 45, fuzzy: 35 };
    const FUZZY_MIN_SCORE = 20;     // bajo esto, letras en orden es ruido
    const FUZZY_MAX_TEXT = 48;      // letras en orden solo contra etiquetas cortas
    const FUZZY_MAX_GAP = 2;        // salto que se perdona sin exigir inicio de palabra (erratas)

    // Pasa un texto a la forma comparable (sin tildes, en minúsculas)
    function normalize(text) {
        return String(text === null || text === undefined ? '' : text)
            .normalize('NFD').replace(COMBINING, '').toLowerCase();
    }

    function charClass(ch) {
        if (LETTER.test(ch)) return 'L';
        if (DIGIT.test(ch)) return 'N';
        return '';
    }

    // Prepara un texto para comparar varias veces: el texto normalizado, para cada carácter
    // normalizado el rango [start, end) que ocupa en el original (para resaltar) y los índices
    // donde empieza una palabra (también donde una letra pasa a número: "ME4240" → "me", "4240").
    function prepare(text) {
        const source = String(text === null || text === undefined ? '' : text);
        let out = '';
        const starts = [];
        const ends = [];
        for (let i = 0; i < source.length;) {
            const ch = String.fromCodePoint(source.codePointAt(i));
            const norm = ch.normalize('NFD').replace(COMBINING, '').toLowerCase();
            const next = i + ch.length;
            if (!norm && ends.length) {
                // Marca combinante suelta (texto ya descompuesto): pertenece al carácter anterior
                for (let k = ends.length - 1; k >= 0 && starts[k] === starts[ends.length - 1]; k--) ends[k] = next;
            }
            for (let k = 0; k < norm.length; k++) {
                starts.push(i);
                ends.push(next);
            }
            out += norm;
            i = next;
        }
        const wordStarts = [];
        let previous = '';
        for (let k = 0; k < out.length; k++) {
            const cls = charClass(out[k]);
            if (cls && cls !== previous) wordStarts.push(k);
            previous = cls;
        }
        return { source, text: out, starts, ends, wordStarts, isWordStart: new Set(wordStarts) };
    }

    // Separa una consulta en términos normalizados
    function tokenize(query) {
        return normalize(query).split(/\s+/).filter(Boolean);
    }

    function range(from, length) {
        return Array.from({ length }, (_, i) => from + i);
    }

    // Iniciales: el término se parte en trozos que son prefijos de palabras sucesivas
    // ("mdo" → "m" de material + "do" de docente). Exige al menos dos trozos. Trozos de una letra
    // solo en términos cortos (siglas): si no, "copiar" encontraría "COPy grades In A Row" y
    // "grades" "GRADE weights and Simulator".
    function initialsMatch(token, prep) {
        const words = prep.wordStarts;
        const text = prep.text;
        const minChunk = token.length <= 4 ? 1 : 2;
        const failed = new Set();
        function from(ti, wi, chunks) {
            if (ti === token.length) return chunks >= 2 ? [] : null;
            const key = `${ti},${wi},${Math.min(chunks, 2)}`;
            if (failed.has(key)) return null;
            for (let w = wi; w < words.length; w++) {
                const start = words[w];
                let length = 0;
                while (ti + length < token.length && text[start + length] === token[ti + length]) length++;
                for (let l = length; l >= minChunk; l--) {
                    const rest = from(ti + l, w + 1, chunks + 1);
                    if (rest) return range(start, l).concat(rest);
                }
            }
            failed.add(key);
            return null;
        }
        return from(0, 0, 0);
    }

    // Letras en orden con saltos chicos, como una errata ("clses" → clases). La primera letra debe
    // empezar una palabra, y un salto mayor solo vale si el tramo siguiente empieza una palabra y
    // tiene al menos dos letras ("matdoc"); así "copiar" no encuentra la "r" suelta de "Copia
    // fácil de integrantes", "notas" la "a" y la "s" de "Notificaciones", ni "mdo" "Forum
    // download".
    function fuzzyMatch(token, prep) {
        const text = prep.text;
        const positions = [];
        let from = 0;
        for (const ch of token) {
            const index = text.indexOf(ch, from);
            if (index < 0) return null;
            positions.push(index);
            from = index + 1;
        }
        if (!prep.isWordStart.has(positions[0])) return null;
        // Tramos contiguos: [inicio en positions, largo]
        const runs = [[0, 1]];
        for (let i = 1; i < positions.length; i++) {
            if (positions[i] === positions[i - 1] + 1) runs[runs.length - 1][1]++;
            else runs.push([i, 1]);
        }
        if (runs.length > (token.length >= 6 ? 3 : 2)) return null;
        let gaps = 0;
        let wordRuns = 1;
        for (let r = 1; r < runs.length; r++) {
            const [first, length] = runs[r];
            const gap = positions[first] - positions[first - 1] - 1;
            const anchored = prep.isWordStart.has(positions[first]) && length >= 2;
            if (gap > FUZZY_MAX_GAP && !anchored) return null;
            if (anchored) wordRuns++;
            gaps += gap;
        }
        const score = TIER.fuzzy - (runs.length - 1) * 6 - Math.min(gaps, 20) * 0.5 + wordRuns * 2;
        return score >= FUZZY_MIN_SCORE ? { score: Math.min(score, TIER.fuzzy), positions } : null;
    }

    // Puntaje de un término normalizado contra un texto preparado: { score, positions } o null.
    // positions son índices del texto normalizado (usa toRanges para el original). Opciones:
    //   fuzzy: false    no acepta letras sueltas en orden (palabras clave, descripciones)
    //   initials: false no acepta iniciales (descripciones largas: "csv" no debe encontrar
    //                   "cursor sobre un visor")
    // Si el término aparece seguido (prefijo, inicio de palabra o, desde 4 letras, subcadena), esa
    // coincidencia gana a una dispersa, así el resaltado marca el tramo contiguo. Con 2 o 3 letras
    // no vale la subcadena en medio de una palabra, solo prefijos e iniciales.
    function scoreToken(token, prep, { fuzzy = true, initials = true } = {}) {
        const text = prep.text;
        const n = token.length;
        if (!n || !text) return null;
        // Un poco más de puntaje cuanto más del texto cubre el término
        const coverage = 5 * n / text.length;
        if (text === token) return { score: TIER.exact, positions: range(0, n) };
        if (text.startsWith(token)) return { score: TIER.prefix + coverage, positions: range(0, n) };
        for (const start of prep.wordStarts) {
            if (start > 0 && text.startsWith(token, start)) {
                return { score: TIER.wordPrefix + coverage, positions: range(start, n) };
            }
        }
        if (n >= 2) {
            // Subcadena en medio de una palabra solo desde 4 letras: con menos es casualidad
            // ("mdo" dentro de "forumDownload")
            const index = n >= 4 ? text.indexOf(token) : -1;
            if (index > 0) return { score: TIER.substring + coverage - Math.min(index, 10) * 0.3, positions: range(index, n) };
            const acronym = initials ? initialsMatch(token, prep) : null;
            if (acronym) return { score: TIER.initials + (prep.isWordStart.has(0) && acronym[0] === 0 ? 3 : 0), positions: acronym };
        }
        if (n >= 3 && fuzzy && text.length <= FUZZY_MAX_TEXT) return fuzzyMatch(token, prep);
        return null;
    }

    // Filtro estricto para textos largos: true si cada término de la consulta empieza una palabra
    // del texto ("not" encuentra "Notas", no "anotado"; "dias" encuentra "días"; "4240" encuentra
    // "ME4240"). Sin letras sueltas ni iniciales. Consulta vacía = todo coincide.
    function matchWords(query, text) {
        const tokens = tokenize(query);
        if (!tokens.length) return true;
        const norm = normalize(text);
        return tokens.every(token => {
            const head = charClass(token[0]);
            for (let index = norm.indexOf(token); index >= 0; index = norm.indexOf(token, index + 1)) {
                if (!head || index === 0 || charClass(norm[index - 1]) !== head) return true;
            }
            return false;
        });
    }

    // Convierte posiciones del texto normalizado en rangos [start, end) del original, unidos
    function toRanges(prep, positions) {
        const sorted = Array.from(new Set(positions)).filter(k => k >= 0 && k < prep.starts.length).sort((a, b) => a - b);
        const ranges = [];
        sorted.forEach(k => {
            const start = prep.starts[k];
            const end = prep.ends[k];
            const last = ranges[ranges.length - 1];
            if (last && start <= last[1]) last[1] = Math.max(last[1], end);
            else ranges.push([start, end]);
        });
        return ranges;
    }

    // Rangos del texto original que coinciden con los términos de la consulta (para <mark>).
    // options como en scoreToken: usa las mismas que para buscar en ese texto.
    function highlight(query, text, options) {
        const prep = typeof text === 'string' ? prepare(text) : text;
        const positions = [];
        tokenize(query).forEach(token => {
            const match = scoreToken(token, prep, options);
            if (match) positions.push(...match.positions);
        });
        return toRanges(prep, positions);
    }

    // Puntaje de un texto suelto contra una consulta (varias palabras = todas deben coincidir).
    // Devuelve { score, ranges } o null. options como en scoreToken.
    function scoreText(query, text, options) {
        const tokens = tokenize(query);
        if (!tokens.length) return null;
        const prep = typeof text === 'string' ? prepare(text) : text;
        let total = 0;
        const positions = [];
        for (const token of tokens) {
            const match = scoreToken(token, prep, options);
            if (!match) return null;
            total += match.score;
            positions.push(...match.positions);
        }
        let score = total / tokens.length;
        if (tokens.length > 1) {
            // La frase completa ("material docente") vale como un solo término
            const phrase = scoreToken(tokens.join(' '), prep, options);
            if (phrase && phrase.score > score) score = phrase.score;
        }
        return { score, ranges: toRanges(prep, positions) };
    }

    // ── Comandos bilingües ──────────────────────────────────────────────────
    // Un comando trae labels { es, en }, keywords { es: [], en: [] } (o un arreglo sin idioma) y
    // hint (texto secundario, p. ej. el código del curso; string o { es, en }). La búsqueda mira
    // siempre los dos idiomas; lo que coincide en el idioma principal vale un poco más.
    const WEIGHTS = { label: 1, keyword: 0.85, hint: 0.7 };
    // Qué acepta cada campo: letras en orden solo las etiquetas; las descripciones (hint), solo
    // coincidencias seguidas. HINT_OPTIONS sirve también para resaltar el hint.
    const FIELD_OPTIONS = {
        label: { fuzzy: true, initials: true },
        keyword: { fuzzy: false, initials: true },
        hint: { fuzzy: false, initials: false }
    };
    const HINT_OPTIONS = FIELD_OPTIONS.hint;
    const OTHER_LANGUAGE_FACTOR = 0.92;
    const LANGUAGES = ['es', 'en'];

    function asList(value) {
        if (value === null || value === undefined || value === '') return [];
        return Array.isArray(value) ? value.filter(v => v !== null && v !== undefined && v !== '') : [value];
    }

    // Campos preparados del comando (se guardan en el mismo objeto para no repetir el trabajo)
    function commandFields(command) {
        if (command._matchFields) return command._matchFields;
        const fields = [];
        const add = (kind, lang, text) => { if (text) fields.push({ kind, lang, prep: prepare(text) }); };
        const labels = command.labels || {};
        LANGUAGES.forEach(lang => add('label', lang, labels[lang]));
        const keywords = command.keywords;
        if (Array.isArray(keywords)) keywords.forEach(k => add('keyword', null, k));
        else if (keywords) {
            LANGUAGES.forEach(lang => asList(keywords[lang]).forEach(k => add('keyword', lang, k)));
            asList(keywords.any).forEach(k => add('keyword', null, k));
        }
        const hint = command.hint;
        if (hint && typeof hint === 'object') LANGUAGES.forEach(lang => add('hint', lang, hint[lang]));
        else add('hint', null, hint);
        Object.defineProperty(command, '_matchFields', { value: fields, enumerable: false, configurable: true });
        return fields;
    }

    function fieldFactor(field, lang) {
        const weight = WEIGHTS[field.kind] || 1;
        return field.lang && field.lang !== lang ? weight * OTHER_LANGUAGE_FACTOR : weight;
    }

    // Puntaje de un comando: { score, alt } o null. alt = true si algún término solo coincide con
    // la etiqueta del otro idioma (la paleta la muestra atenuada: "Grades · Notas").
    function scoreCommand(query, command, { lang = 'es' } = {}) {
        const tokens = tokenize(query);
        if (!tokens.length) return null;
        const fields = commandFields(command);
        const other = lang === 'en' ? 'es' : 'en';
        const primaryLabel = fields.find(f => f.kind === 'label' && f.lang === lang);
        const otherLabel = fields.find(f => f.kind === 'label' && f.lang === other);
        let total = 0;
        let alt = false;
        for (const token of tokens) {
            let best = 0;
            for (const field of fields) {
                const match = scoreToken(token, field.prep, FIELD_OPTIONS[field.kind]);
                if (match) best = Math.max(best, match.score * fieldFactor(field, lang));
            }
            if (!best) return null;
            total += best;
            if (otherLabel && primaryLabel && primaryLabel.prep.text !== otherLabel.prep.text
                && !scoreToken(token, primaryLabel.prep) && scoreToken(token, otherLabel.prep)) alt = true;
        }
        let score = total / tokens.length;
        if (tokens.length > 1) {
            const phrase = tokens.join(' ');
            fields.filter(f => f.kind !== 'hint').forEach(field => {
                const match = scoreToken(phrase, field.prep, { fuzzy: false });
                if (match) score = Math.max(score, match.score * fieldFactor(field, lang));
            });
        }
        return { score, alt };
    }

    // Ordena comandos por puntaje. options: { lang, boost(command) → número extra }.
    // Suma command.priority (número) al puntaje. Empates: orden original.
    function rank(query, commands, { lang = 'es', boost } = {}) {
        const results = [];
        commands.forEach((command, index) => {
            const match = scoreCommand(query, command, { lang });
            if (!match) return;
            const extra = (Number(command.priority) || 0) + (boost ? Number(boost(command)) || 0 : 0);
            results.push({ command, score: match.score + extra, alt: match.alt, index });
        });
        results.sort((a, b) => b.score - a.score || a.index - b.index);
        return results;
    }

    window.UcursedntMatch = {
        TIER,
        HINT_OPTIONS,
        normalize,
        prepare,
        tokenize,
        scoreToken,
        scoreText,
        matchWords,
        toRanges,
        highlight,
        scoreCommand,
        rank
    };
})();
