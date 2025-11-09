import puppeteer from 'puppeteer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs/promises';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function verifyPdfUpload() {
    const browser = await puppeteer.launch({ headless: false }); // visible browser for debugging
    const page = await browser.newPage();
    
    // Enable console log collection
    page.on('console', msg => console.log('Browser console:', msg.text()));
    
    try {
        // Navigate to the upload page (adjust port if needed)
        await page.goto('http://localhost:5174/upload');
        console.log('Navigated to upload page');
        
        // Create a test PDF file
        const testPdfPath = path.join(__dirname, 'test.pdf');
        // Simple PDF content
        const pdfContent = '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R>>endobj\nxref\n0 4\n0000000000 65535 f\n0000000009 00000 n\n0000000052 00000 n\n0000000101 00000 n\n trailer<</Size 4/Root 1 0 R>>\nstartxref\n167\n%%EOF\n';
        await fs.writeFile(testPdfPath, pdfContent);

        // Wait for file input and upload the test PDF
        const [fileChooser] = await Promise.all([
            page.waitForFileChooser(),
            page.click('input[type="file"]')
        ]);
        await fileChooser.accept([testPdfPath]);
        console.log('Uploaded test PDF');

        // Click the analyze/submit button (adjust selector based on your UI)
        await page.click('button[type="submit"]');
        console.log('Clicked submit');

        // Wait a moment for processing and check console for errors
        await page.waitForTimeout(2000);
        
        // Clean up test file
        await fs.unlink(testPdfPath);
        
        console.log('Test completed - check above for any PDF.js worker errors');
    } catch (error) {
        console.error('Test failed:', error);
    } finally {
        await browser.close();
    }
}

verifyPdfUpload().catch(console.error);