// Local type for PdfConversionResult (was imported from "./types" which can be missing)
type PdfConversionResult = {
    imageUrl: string;
    file: File | null;
    error?: string;
};

// For Vite (and many bundlers) pdf.js expects GlobalWorkerOptions.workerSrc to be
// a string URL pointing to the worker script. Prefer using a bundler-managed URL
// so the worker is copied/hashed by the bundler and kept in sync with `pdfjs-dist`.
// Vite supports importing an asset URL with the `?url` suffix.
// @ts-ignore - asset import provided by Vite
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
// (Fallback) If you prefer a public copy, `/pdf.worker.min.mjs` from `public/` will also work.

let pdfjsLib: any = null;
let isLoading = false;
let loadPromise: Promise<any> | null = null;

async function loadPdfJs(): Promise<any> {
    if (pdfjsLib) return pdfjsLib;
    if (loadPromise) return loadPromise;

    isLoading = true;
    
    // @ts-expect-error - pdf.mjs is designed to be side-effect imported
    loadPromise = import("pdfjs-dist/build/pdf.mjs").then((lib) => {
        // Set the workerSrc to the bundler-provided asset URL so Vite will
        // serve and version the worker file correctly in dev and production.
        lib.GlobalWorkerOptions.workerSrc = workerUrl;
        pdfjsLib = lib;
        isLoading = false;
        return lib;
    });

    return loadPromise;
}

export async function convertPdfToImage(
    file: File
): Promise<PdfConversionResult> {
    try {
        const lib = await loadPdfJs();

        const arrayBuffer = await file.arrayBuffer();
        const pdf = await lib.getDocument({ data: arrayBuffer }).promise;
        const page = await pdf.getPage(1);

        const viewport = page.getViewport({ scale: 4 });
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        if (context) {
            context.imageSmoothingEnabled = true;
            context.imageSmoothingQuality = "high";
        }

        await page.render({ canvasContext: context!, viewport }).promise;

        return new Promise((resolve) => {
            canvas.toBlob(
                (blob) => {
                    if (blob) {
                        // Create a File from the blob with the same name as the pdf
                        const originalName = file.name.replace(/\.pdf$/i, "");
                        const imageFile = new File([blob], `${originalName}.png`, {
                            type: "image/png",
                        });

                        resolve({
                            imageUrl: URL.createObjectURL(blob),
                            file: imageFile,
                        });
                    } else {
                        resolve({
                            imageUrl: "",
                            file: null,
                            error: "Failed to create image blob",
                        });
                    }
                },
                "image/png",
                1.0
            ); // Set quality to maximum (1.0)
        });
    } catch (err) {
        // Provide more detailed error logging
        console.error("PDF Conversion Error:", err);
        return {
            imageUrl: "",
            file: null,
            error: `Failed to convert PDF: ${err}`,
        };
    }
}