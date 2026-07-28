import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const execAsync = promisify(exec);

/**
 * Get PDF page count using pdfinfo
 */
export async function getPageCount(filePath) {
  try {
    const { stdout } = await execAsync(`pdfinfo "${filePath}" | grep Pages:`);
    return parseInt(stdout.split(':')[1].trim());
  } catch (err) {
    // Fallback: use qpdf
    try {
      const { stdout } = await execAsync(`qpdf --show-npages "${filePath}"`);
      return parseInt(stdout.trim());
    } catch (err2) {
      throw new Error('Could not determine page count');
    }
  }
}

/**
 * Get PDF dimensions and metadata
 */
export async function getPDFInfo(filePath) {
  try {
    const { stdout } = await execAsync(`pdfinfo "${filePath}"`);
    const info = {};
    stdout.split('\n').forEach(line => {
      const [key, ...valueParts] = line.split(':');
      if (key && valueParts.length) {
        info[key.trim()] = valueParts.join(':').trim();
      }
    });
    return info;
  } catch (err) {
    throw new Error('Could not read PDF metadata');
  }
}

/**
 * Merge multiple PDFs into one
 */
export async function mergePDFs(filePaths, outputPath) {
  if (filePaths.length === 0) {
    throw new Error('No files to merge');
  }
  
  if (filePaths.length === 1) {
    await fs.copyFile(filePaths[0], outputPath);
    return outputPath;
  }
  
  const inputFiles = filePaths.map(f => `"${f}"`).join(' ');
  await execAsync(`pdfunite ${inputFiles} "${outputPath}"`);
  return outputPath;
}

/**
 * Split PDF by page range
 */
export async function splitPDF(inputPath, outputPath, pages) {
  // pages can be: "1", "1-5", "1,3,5", "1-3,5,7-9"
  await execAsync(`pdfseparate -f ${pages} "${inputPath}" "${outputPath}"`);
  return outputPath;
}

/**
 * Extract specific pages from PDF
 */
export async function extractPages(inputPath, outputDir, pageList) {
  // pageList is array of page numbers [1, 3, 5]
  const pages = pageList.join(',');
  const tempMerged = path.join(outputDir, `${uuidv4()}_temp.pdf`);
  
  // First extract individual pages, then merge them
  const extractedFiles = [];
  for (const pageNum of pageList) {
    const extractedPath = path.join(outputDir, `${uuidv4()}_page${pageNum}.pdf`);
    await execAsync(`pdfseparate -f ${pageNum} -l ${pageNum} "${inputPath}" "${extractedPath}"`);
    extractedFiles.push(extractedPath);
  }
  
  // Merge extracted pages
  await mergePDFs(extractedFiles, tempMerged);
  
  // Clean up individual files
  for (const f of extractedFiles) {
    await fs.unlink(f).catch(() => {});
  }
  
  return tempMerged;
}

/**
 * Remove specific pages from PDF
 */
export async function removePages(inputPath, outputPath, pagesToRemove) {
  // pagesToRemove is array like [2, 4, 6]
  const pageCount = await getPageCount(inputPath);
  const pagesToKeep = [];
  
  for (let i = 1; i <= pageCount; i++) {
    if (!pagesToRemove.includes(i)) {
      pagesToKeep.push(i);
    }
  }
  
  if (pagesToKeep.length === 0) {
    throw new Error('Cannot remove all pages');
  }
  
  return extractPages(inputPath, path.dirname(outputPath), pagesToKeep)
    .then(tempPath => fs.rename(tempPath, outputPath));
}

/**
 * Rotate pages in PDF
 */
export async function rotatePages(inputPath, outputPath, pages, rotation) {
  // rotation: 90, 180, 270
  // pages: array of page numbers to rotate
  
  const pageCount = await getPageCount(inputPath);
  const tempDir = path.dirname(inputPath);
  
  // Create rotation spec for pdftk-style: 1-2east 3west 4-5north
  const rotationSuffix = rotation === 90 ? 'east' : rotation === 180 ? 'south' : 'west';
  
  // Build page ranges
  const ranges = [];
  let rangeStart = null;
  let prevPage = null;
  
  const sortedPages = [...pages].sort((a, b) => a - b);
  
  for (const pageNum of sortedPages) {
    if (rangeStart === null) {
      rangeStart = pageNum;
      prevPage = pageNum;
    } else if (pageNum === prevPage + 1) {
      prevPage = pageNum;
    } else {
      ranges.push({ start: rangeStart, end: prevPage });
      rangeStart = pageNum;
      prevPage = pageNum;
    }
  }
  if (rangeStart !== null) {
    ranges.push({ start: rangeStart, end: prevPage });
  }
  
  // Build pdftk command
  let catCmd = '';
  let currentPage = 1;
  
  for (const range of ranges) {
    if (range.start > currentPage) {
      catCmd += `${currentPage}-${range.start - 1} `;
    }
    catCmd += `${range.start}-${range.end}${rotationSuffix} `;
    currentPage = range.end + 1;
  }
  
  if (currentPage <= pageCount) {
    catCmd += `${currentPage}-${pageCount}`;
  }
  
  // Use qpdf for rotation as it's more reliable
  const rotateArgs = [];
  for (const pageNum of pages) {
    rotateArgs.push(`--rotate=${pageNum}:${rotation}`);
  }
  
  await execAsync(`qpdf "${inputPath}" "${outputPath}" ${rotateArgs.join(' ')}`);
  return outputPath;
}

/**
 * Compress PDF with different quality levels
 */
export async function compressPDF(inputPath, outputPath, quality = 'medium', targetSizeKB = null) {
  // quality: 'maximum', 'medium', 'minimum'
  
  let gsQuality;
  switch (quality) {
    case 'maximum':
      gsQuality = '/prepress'; // ~300 DPI
      break;
    case 'minimum':
      gsQuality = '/screen'; // ~72 DPI
      break;
    case 'custom':
      // Will handle target size separately
      gsQuality = '/ebook'; // ~150 DPI
      break;
    default:
      gsQuality = '/ebook';
  }
  
  if (targetSizeKB) {
    // Iterative compression to reach target size
    const qualities = ['/prepress', '/ebook', '/screen'];
    let bestOutput = outputPath;
    let lastSuccess = false;
    
    for (const q of qualities) {
      const tempPath = outputPath + '.temp_' + q.replace('/', '');
      try {
        await execAsync(`gs -sDEVICE=pdfwrite -dCompatibilityLevel=1.4 -dPDFSETTINGS=${q} -dNOPAUSE -dBATCH -dSAFER -sOutputFile="${tempPath}" "${inputPath}"`);
        
        const stats = await fs.stat(tempPath);
        const sizeKB = Math.round(stats.size / 1024);
        
        if (sizeKB <= targetSizeKB) {
          await fs.rename(tempPath, outputPath);
          return outputPath;
        }
        
        // Keep the smallest that's still reasonable
        if (!lastSuccess) {
          bestOutput = tempPath;
        } else {
          await fs.unlink(tempPath).catch(() => {});
        }
        lastSuccess = true;
      } catch (err) {
        console.error('Compression error:', err);
      }
    }
    
    // If we couldn't reach target, use the best we got
    if (bestOutput !== outputPath) {
      await fs.rename(bestOutput, outputPath);
    }
    
    return outputPath;
  }
  
  // Standard compression without target size
  await execAsync(`gs -sDEVICE=pdfwrite -dCompatibilityLevel=1.4 -dPDFSETTINGS=${gsQuality} -dNOPAUSE -dBATCH -dSAFER -sOutputFile="${outputPath}" "${inputPath}"`);
  return outputPath;
}

/**
 * Normalize/smart align PDF pages
 */
export async function smartAlign(inputPath, outputPath, targetWidth = null, targetHeight = null) {
  // Get page info
  const info = await getPDFInfo(inputPath);
  
  // Parse page size (e.g., "8.50 x 11.00 in")
  let pageWidth = 612; // Default letter width in points
  let pageHeight = 792; // Default letter height in points
  
  if (info['Page size']) {
    const match = info['Page size'].match(/([\d.]+)\s+x\s+([\d.]+)/);
    if (match) {
      // Convert inches to points (1 inch = 72 points)
      pageWidth = parseFloat(match[1]) * 72;
      pageHeight = parseFloat(match[2]) * 72;
    }
  }
  
  // Default to Letter size if not specified
  const finalWidth = targetWidth || pageWidth || 612;
  const finalHeight = targetHeight || pageHeight || 792;
  
  // Use Ghostscript to normalize page size while centering content
  await execAsync(
    `gs -sDEVICE=pdfwrite -dNOPAUSE -dBATCH -dSAFER ` +
    `-dFIXEDMEDIA -dPDFFitPage ` +
    `-g${Math.round(finalWidth)}x${Math.round(finalHeight)} ` +
    `-sOutputFile="${outputPath}" "${inputPath}"`
  );
  
  return outputPath;
}

/**
 * Generate thumbnail/preview image from PDF page
 */
export async function generatePreview(inputPath, outputPath, pageNum = 1, width = 200) {
  const dpi = Math.round(width * 72 / (width * 0.75)); // Approximate calculation
  
  await execAsync(
    `gs -sDEVICE=pngalpha -dNOPAUSE -dBATCH -dSAFER ` +
    `-dFirstPage=${pageNum} -dLastPage=${pageNum} ` +
    `-r${dpi} -sOutputFile="${outputPath}" "${inputPath}"`
  );
  
  return outputPath;
}

/**
 * Reorder pages in PDF according to new order
 */
export async function reorderPages(inputPath, outputPath, newOrder) {
  // newOrder is array like [1, 3, 2, 4] meaning page 1 stays first, page 3 becomes second, etc.
  const pageCount = await getPageCount(inputPath);
  
  if (newOrder.length !== pageCount) {
    throw new Error('New order must include all pages');
  }
  
  // Validate order
  const sorted = [...newOrder].sort((a, b) => a - b);
  for (let i = 0; i < pageCount; i++) {
    if (sorted[i] !== i + 1) {
      throw new Error('Invalid page order');
    }
  }
  
  // Use pdfseparate to extract and reassemble
  const pages = newOrder.join(',');
  const tempPattern = path.join(path.dirname(inputPath), 'temp_page_%d.pdf');
  
  // Extract all pages
  await execAsync(`pdfseparate "${inputPath}" "${tempPattern}"`);
  
  // Build new order file list
  const reorderedFiles = newOrder.map(n => 
    path.join(path.dirname(inputPath), `temp_page_${n}.pdf`)
  );
  
  // Merge in new order
  await mergePDFs(reorderedFiles, outputPath);
  
  // Cleanup temp files
  for (let i = 1; i <= pageCount; i++) {
    await fs.unlink(path.join(path.dirname(inputPath), `temp_page_${i}.pdf`)).catch(() => {});
  }
  
  return outputPath;
}

/**
 * Duplicate specific pages in PDF
 */
export async function duplicatePages(inputPath, outputPath, pagesToDuplicate) {
  const pageCount = await getPageCount(inputPath);
  const newOrder = [];
  
  for (let i = 1; i <= pageCount; i++) {
    newOrder.push(i);
    if (pagesToDuplicate.includes(i)) {
      newOrder.push(i); // Add duplicate
    }
  }
  
  return reorderPages(inputPath, outputPath, newOrder);
}

/**
 * Safe file operation with cleanup on failure
 */
export async function safeFileOperation(operation, tempFiles) {
  try {
    const result = await operation();
    return result;
  } catch (err) {
    // Cleanup temp files on failure
    for (const f of tempFiles) {
      await fs.unlink(f).catch(() => {});
    }
    throw err;
  }
}

/**
 * Validate PDF file
 */
export async function validatePDF(filePath) {
  try {
    const stats = await fs.stat(filePath);
    if (stats.size === 0) {
      return { valid: false, error: 'Empty file' };
    }
    
    // Check if it's actually a PDF
    const header = await fs.readFile(filePath, { encoding: 'utf-8' });
    if (!header.startsWith('%PDF')) {
      return { valid: false, error: 'Not a valid PDF file' };
    }
    
    const pageCount = await getPageCount(filePath);
    return { valid: true, pageCount, size: stats.size };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}
