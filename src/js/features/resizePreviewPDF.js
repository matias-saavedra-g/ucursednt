(async function() {
    // Check if the page URL matches the PDF viewer pattern
    const pdfViewerURL = /https:\/\/www\.u-cursos\.cl\/[^/]+\/\d+\/\d+\/[^/]+\/[^/]+\/(material_docente|material_alumnos)\/detalle\?id=\d+/;

    if (pdfViewerURL.test(window.location.href) && await UcursedntUtils.Settings.isEnabled('resizePreviewPDF')) {
        // Target the <object> element that contains the PDF
        let pdfContainer = document.querySelector("#body > div.streaming.no-movil > div");

        if (pdfContainer) {
            // Apply resizable and overflow properties
            pdfContainer.style.resize =  "vertical";
            pdfContainer.style.overflow = "hidden";
            pdfContainer.style.maxHeight = "1000%";

            // Let childs to be resized
            pdfContainer.children[0].style.width = "100%";
            pdfContainer.children[0].style.height = "100%";
            pdfContainer.children[0].style.maxWidth = "100%";
            pdfContainer.children[0].style.maxHeight = "100%";
            pdfContainer.children[0].style.overflow = "auto";

            // Logro por interacción: primer hover sobre el visor redimensionable
            pdfContainer.addEventListener("mouseover", () => UcursedntUtils.Flags.setOnce("resizableFirstHover"));
        }
    }
})();
