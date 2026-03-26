const fs = require('fs');
const path = require('path');

const dir = 'g:/VsWorkspace/badhon-Workspace'; // Wait, let me use the exact path
const actualDir = 'g:/VsWorkspace/badhon-uftb/presentSlid';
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
    const filePath = path.join(actualDir, slide);
    if (!fs.existsSync(filePath)) {
        console.warn('File not found:', filePath);
        return;
    }
    
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Remove the ugly static visual navigation injected previously
    content = content.replace(/<!-- NAV_START -->[\s\S]*?<!-- NAV_END -->/g, '');
    content = content.replace(/<!-- HIDDEN_NAV_START -->[\s\S]*?<!-- HIDDEN_NAV_END -->/g, '');

    const prevSlide = index > 0 ? slides[index - 1] : null;
    const nextSlide = index < slides.length - 1 ? slides[index + 1] : null;

    let prevJS = prevSlide ? "'" + prevSlide + "'" : "null";
    let nextJS = nextSlide ? "'" + nextSlide + "'" : "null";

    const hiddenNavScript = `
<!-- HIDDEN_NAV_START -->
<script>
    const prevSlide = ${prevJS};
    const nextSlide = ${nextJS};

    // Core Keyboard Navigation
    document.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' && nextSlide) {
            window.location.href = nextSlide;
        } else if (e.key === 'ArrowLeft' && prevSlide) {
            window.location.href = prevSlide;
        }
    });

    // Repurpose all existing 'useless/empty' buttons to serve as organic presentation flow navigators
    document.querySelectorAll('button, div[role="button"], a').forEach(btn => {
        // Only hijack if we have a next slide and the anchor/button doesn't have a valid real external link
        const isAnchor = btn.tagName.toLowerCase() === 'a';
        if (nextSlide && (!isAnchor || !btn.href || btn.href.endsWith('#') || btn.href === window.location.href)) {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                window.location.href = nextSlide;
            });
            btn.style.cursor = 'pointer';
        }
    });
</script>
<!-- HIDDEN_NAV_END -->
</body>`;

    if (content.includes('</body>')) {
        content = content.replace('</body>', hiddenNavScript);
    } else {
        content += hiddenNavScript;
    }

    fs.writeFileSync(filePath, content, 'utf8');
});

console.log('Visual nav stripped, existing buttons repurposed for organic flow.');
