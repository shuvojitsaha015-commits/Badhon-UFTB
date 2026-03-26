const fs = require('fs');
const path = require('path');

const dir = 'g:/VsWorkspace/badhon-uftb/presentSlid';
const slides = [
    '1_Introduction.html',
    '2_Database_Architecture.html',
    '3_Backend_Security.html',
    '4_Frontend_Ecosystem.html',
    '5_Core_CMS_Operations.html',
    '6_Future_Scalability.html',
    '7_Enterprise_Infrastructure.html'
];

slides.forEach((slide, index) => {
    const filePath = path.join(dir, slide);
    if (!fs.existsSync(filePath)) {
        console.warn('File not found:', filePath);
        return;
    }
    
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Remove the previous HIDDEN_NAV script we injected
    content = content.replace(/<!-- HIDDEN_NAV_START -->[\s\S]*?<!-- HIDDEN_NAV_END -->/g, '');
    content = content.replace(/<!-- DOM_CLEANUP_START -->[\s\S]*?<!-- DOM_CLEANUP_END -->/g, '');

    const prevSlide = index > 0 ? slides[index - 1] : null;
    const nextSlide = index < slides.length - 1 ? slides[index + 1] : null;

    let prevJS = prevSlide ? "'" + prevSlide + "'" : "null";
    let nextJS = nextSlide ? "'" + nextSlide + "'" : "null";

    const cleanupScript = `
<!-- DOM_CLEANUP_START -->
<script>
    const prevSlide = ${prevJS};
    const nextSlide = ${nextJS};

    // 1. Keyboard & Presenter Remote Navigation
    document.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ' || e.key === 'Enter') {
            if (nextSlide) window.location.href = nextSlide;
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
            if (prevSlide) window.location.href = prevSlide;
        }
    });

    // 2. Click Navigation (Clicking right 50% = Next, left 50% = Prev)
    // We attach this to body so it doesn't interfere but guarantees organic slides progression.
    document.body.addEventListener('click', (e) => {
        // Ignore clicks if user is highlighting text
        if (window.getSelection().toString().length > 0) return;
        
        if (e.clientX > window.innerWidth / 2) {
             if (nextSlide) window.location.href = nextSlide;
        } else {
             if (prevSlide) window.location.href = prevSlide;
        }
    });

    // 3. Purge Useless Buttons & Empty Links
    document.querySelectorAll('button, div[role="button"], a').forEach(el => {
        const tag = el.tagName.toLowerCase();
        if (tag === 'button' || tag === 'div') {
            el.remove(); 
        } else if (tag === 'a') {
            if (!el.href || el.href.endsWith('#') || el.href === window.location.href) {
                el.remove();
            }
        }
    });

    // 4. Purge Unused/Placeholder Generic Cards & Text
    // This finds nodes containing "Lorem ipsum" or generic UI placeholders, and removes them or their wrapper.
    const sweepPlaceholders = () => {
        const textElements = document.querySelectorAll('p, span, h1, h2, h3, h4, h5, h6, div');
        textElements.forEach(el => {
            // Only process leafs
            if (el.children.length === 0 && el.innerText) {
                const text = el.innerText.toLowerCase().trim();
                if (
                    text.includes('lorem ipsum') || 
                    text.includes('enter your details') || 
                    text.includes('description goes here') ||
                    text === 'button'
                ) {
                    // It's generic! We hide it.
                    el.style.display = 'none';
                    // If it belongs to a generic card, let's try to clear the card's inner HTML to preserve layout block but remove content
                    const parentCard = el.closest('div[style*="border"], div[class*="card"]');
                    if(parentCard && parentCard !== document.body) {
                        parentCard.innerHTML = '';
                        parentCard.style.opacity = '0.05'; // leave a shadow of it for structural integrity
                    }
                }
            }
        });
    }
    
    // Execute after a slight delay to ensure browser paints structure completely
    setTimeout(sweepPlaceholders, 50);

</script>
<!-- DOM_CLEANUP_END -->
</body>`;

    if (content.includes('</body>')) {
        content = content.replace('</body>', cleanupScript);
    } else {
        content += cleanupScript;
    }

    fs.writeFileSync(filePath, content, 'utf8');
});

console.log('DOM Purification & Generic Sweeping logic injected.');
