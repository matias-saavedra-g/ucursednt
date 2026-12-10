// Basado en https://github.com/Nyveon/tU-Cursos - Modificado por matias-saavedra-g el 2024.07.16

(async function() {
    const paragraph_limit = 5;
    const text = document.getElementsByClassName('texto');

    /**
     * Smartly counts the number of lines/paragraphs in an HTML element 
     * by checking for <p> tags, <br> tags, or plain text newlines.
     */
    function countLines(elem) {
        // 1. Check if the post uses <p> tags
        const pTags = elem.querySelectorAll('p').length;
        if (pTags > 0) return pTags;
        
        // 2. Check if the post uses <br> tags (1 break = 2 lines)
        const brTags = elem.querySelectorAll('br').length;
        if (brTags > 0) return brTags + 1;
        
        // 3. Fallback: Count visual newlines in the raw text
        const textLines = elem.innerText.split('\n').filter(line => line.trim().length > 0);
        return textLines.length > 0 ? textLines.length : 1;
    }

    // Solo en foros (de cursos, comunidades o instituciones, de cualquier facultad)
    if (!UcursedntUtils.Ucursos.isForumPage()) return;
    if (!await UcursedntUtils.Settings.isEnabled('muchoTexto')) return;

    // Add modern CSS styles for Mucho Texto buttons
    function addMuchoTextoStyles() {
        if (document.querySelector('#mucho-texto-styles')) return;

        const style = document.createElement('style');
        style.id = 'mucho-texto-styles';
        style.textContent = `
            .show-more-button {
                background: none;
                border: none;
                padding: 0;
                cursor: pointer;
                font-size: 12px;
                color: inherit;
                opacity: 0.6;
                text-decoration: underline;
                text-underline-offset: 3px;
                display: inline-flex;
                align-items: center;
                gap: 4px;
                margin: 6px 0 2px;
                transition: opacity 0.2s ease;
            }
            
            .show-more-button:hover {
                opacity: 1;
            }
            
            .show-more-button:active {
                opacity: 0.4;
            }
            
            .mucho-texto-content {
                overflow: hidden;
                max-height: 0;
                opacity: 0;
                transition: max-height 0.35s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease;
            }
            
            .mucho-texto-content.expanded {
                opacity: 1;
            }
        `;
        
        document.head.appendChild(style);
    }

    // Initialize styles
    addMuchoTextoStyles();

    function processTexto(texto) {
        if (texto.dataset.ucdMuchoTexto) return;
        texto.dataset.ucdMuchoTexto = 'true';

        const options = texto.lastElementChild;
        // Safety check: Ensure we are only pulling out the options menu, not actual text
        const hasOptions = options && options.classList.contains('opciones');
        
        if (hasOptions) texto.removeChild(options);

        const text_length = countLines(texto);
        
        if (text_length > paragraph_limit) {
            
            // 1. Create the wrapper
            const wrapper = document.createElement('div');
            wrapper.className = 'mucho-texto-content';
            
            // 2. Physically move all existing child nodes into the wrapper safely
            while (texto.firstChild) {
                wrapper.appendChild(texto.firstChild);
            }

            // 3. Create the toggle button
            const btn = document.createElement('button');
            btn.className = 'show-more-button';
            btn.setAttribute('data-more', '0');
            UcursedntUtils.DOM.setTrustedHTML(btn, '<i class="fa-regular fa-expand-alt"></i> Es Mucho Texto');

            // 4. Attach event listener
            btn.addEventListener('click', async function () {
                UcursedntUtils.Flags.setOnce("showMoreFirstClick");
                
                // Toggle de texto corto y largo
                const moreText = this.getAttribute('data-more') === "0";
                this.setAttribute('data-more', moreText ? "1" : "0");
                UcursedntUtils.DOM.setTrustedHTML(this, moreText ? '<i class="fa-regular fa-compress-alt"></i> Menos texto' : '<i class="fa-regular fa-expand-alt"></i> Es Mucho Texto');

                const textContent = this.previousElementSibling;
                if (moreText) {
                    textContent.style.maxHeight = textContent.scrollHeight + "px";
                    textContent.classList.add("expanded");
                } else {
                    textContent.style.maxHeight = "0";
                    textContent.classList.remove("expanded");
                }
            });

            // 5. Inject the wrapper and button back into the post
            texto.appendChild(wrapper);
            texto.appendChild(btn);
        }
        
        // 6. Put the options footer back at the bottom if it existed
        if (hasOptions) texto.appendChild(options);
    }

    Array.from(text).forEach(processTexto);

    // Posts agregados después por la autocarga de páginas (autoPreload.js)
    document.addEventListener('ucd:content-added', event => {
        ((event.detail && event.detail.nodes) || []).forEach(node => {
            if (node.nodeType === 1) node.querySelectorAll('.texto').forEach(processTexto);
        });
    });
})();