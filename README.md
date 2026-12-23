# Rolefit

[Open Rolefit](https://rolefit-cv-match-4p7k.colorfulcarrot2.chatgpt.site)

Rolefit compares a CV and a job advert in a browser. It uses a deterministic English-language matching engine and a rule-based cover letter editor. There is no AI service, application server, user account or telemetry.

## Run the site

Open the standalone HTML file in a recent desktop browser. To rebuild it from the source folder, run `node standalone.cjs`. The script writes Rolefit.html in your current directory. It accepts a different output path as its first argument. No package installation is needed.

The standalone file includes the Word and PDF readers as local scripts, so uploading a DOCX works offline even when the browser blocks imports from temporary URLs or lacks native ZIP decompression. If you download an update, open the new file. A previously downloaded copy will keep using its old readers.

For a hosted version, serve the contents of `dist/` as static files over HTTPS. For development, run `python -m http.server 8080 --bind 127.0.0.1 --directory dist` from this directory, then visit http://127.0.0.1:8080/ in your browser. The server must send JavaScript MIME types for .js and .mjs files. Use the standalone build when opening from disk so the PDF and Word libraries are embedded.

## Check the workflow

Add your CV and paste the job advert, or choose **Try an example** to fill both fields. Select **Check CV match**. The example shows how describing branching and pull requests as version control can make existing skills easier to match. It uses the same scoring rules as your own CV.

- **Match** shows the original score and a link to the revised draft. Expand a section to see improvements, tailoring tips or the score breakdown. Select a keyword to compare its source lines.
- **Updated CV** lets you review the changes, edit the draft and download it. The draft score updates as you type.
- **Cover letter** selects a relevant example, keeps the context behind it and suggests how you might help the team. Select **Personalise** to give a reason in your own words, edit the example or correct the name, role and employer. Check any proposed approach before using it. **Update draft** rewrites the letter. **Undo rewrite** brings back the last version while the new draft is unchanged. Choose **Copy** or **Download Word** for the finished letter.

File selection starts a three-second window. You can cancel or type the advert while the file is read. If extraction takes longer, the app waits for it to complete. Pasting CV text and opening saved reports do not trigger this countdown.

## Review a cover letter

Expand **Letter review** above the editor. Each row is worth 0, 1 or 2. Editing the letter updates this review without changing the CV score. A skills list on its own earns no example points. The same checks apply to an edited letter or text pasted into the editor.

| Check | 0 · Missing | 1 · Partial | 2 · Clear |
| --- | --- | --- | --- |
| Motivation | No reason given | General interest | A personal reason or relevant career change |
| Job or employer | No reference to the work | Title, employer or general overlap | Role or employer plus a specific detail from the advert |
| Example and impact | Skills only | A personal action | Action with an outcome or scale |
| Contribution | No offer | A general offer | An example and a concrete step related to the work |
| Clarity and finish | Empty or unfinished | Structure, length or wording needs attention | Short paragraphs, greeting, sign-off and name |

The ten-point scale is a Rolefit writing aid inspired by the [Cuyamaca Career Center rubric](https://www.cuyamaca.edu/student-support/career-center/pdf/cover-letter-rubric.pdf) and [Oxford’s guidance on covering letters](https://www.ox.ac.uk/careers/careers-guidance/job-search-and-applications/writing-applications/cover-letters). It looks for English words, sentence patterns and overlap with the advert. It can miss unusual phrasing or give credit for a weak example. It cannot check sincerity, verify claims, proofread reliably or predict a hiring decision.

Only the original CV, the advert and your optional answers inform a new letter. If your best example is in the updated CV, copy it into **Personalise**. Unfinished prompts trigger a warning before copying or exporting. Existing saved letters keep their original text. Saving a report also saves your personalisation notes in the browser.

## Download a revised CV

Select **Review updated CV** from **Match** to compare the draft score with the original. **What changed?** shows the automatic edits. **View original** shows the source text. Saving a report keeps the edited CV and letter locally. The original file is never overwritten.

Rolefit clarifies some existing examples, such as combining a task and the tools explicitly listed for that task. It also standardises headings, prioritises matching skills and sorts complete bullets within a role. If the CV lacks a skills section, it can extract a short list from skills named in action statements. Changes to ordering alone earn no points. The draft leaves unsupported requirements for you to review.

For a recognised career objective and job title, Rolefit can bring forward relevant work or qualifications from elsewhere in the CV. Check the headline, profile and the before-and-after wording. Employment titles and dates stay in the work history.

Expand **Add examples** to see questions ranked by their potential impact. Each question needs a related line in the CV and a gap in the advert. A GitHub mention, for example, can prompt a question about Git. These suggestions may include experience you do not have. Skip them or edit the details, choose the relevant role or project and confirm that the statement is true. **Add an example** lets you write your own bullet. Suggestions outside the editor are excluded from the score and download. The app recalculates the remaining points after each edit.

Check the draft against the original, including the dates, claims and contact details. Under **Updated CV**, open **Format** to select PDF or Word. Choose **Done** to confirm, then use the download button. Rolefit reads the resulting file through the upload parser and checks its score against the draft before saving it. PDF downloads also have their extracted text compared with the edited draft.

PDF uploads default to a new single-column A4 PDF with selectable text. This export reflows text and replaces any original columns, images and styling. If the PDF font cannot represent a character or the verification fails, the app offers Word. Word, TXT and pasted text default to Word. When uploading a DOCX, choose **Original** to apply the revised wording to a copy in Word format, or **Single column** for a fresh document. Other inputs always use a single column.

The original layout retains the document’s styles, media, links, headers, footers and metadata, including comments or revision history if present. Check links, line wrapping and page breaks in a compatible document viewer. For complex changes that cannot be verified against the original, the app asks before using a new single-column layout. Extra blank lines in the editor do not add spacing to the original Word layout.

The app accepts PDF files with selectable text, DOCX and plain text. It limits files to 10 MB, PDFs to 50 pages and either input to 120,000 characters. Use **Choose pages** before editing a multi-page upload. Ordinary CVs start with all pages included. If the reader detects several versions or unreadable pages, it asks which pages to use. Only selected text is included in saved PDF reports. Review the text and reading order, especially for multi-column layouts. Image-only PDFs need text recognition (OCR) first. Password-protected PDFs require an unlocked copy.

## How the estimate works

The app handles plain text and common Markdown headings, emphasis and bullets. It excludes recognised benefits sections. It selects up to 36 terms from the advert using a dictionary, aliases, headings, repetition and fallback vocabulary. It assigns weights of 3 to apparent essentials, 2 to ordinary terms and 1 to desirable ones. Points come from three checks.

- Up to 65 points for the share of the total term weight matched in the CV. Recognised alternatives such as “AWS or Azure” count once. The strongest supported option supplies the evidence. The target headline earns no points.
- Up to 20 points for the share supported by an action statement of at least five words. Recognised qualifications can also count directly as evidence.
- Three points each for contact details, experience or projects, skills, education or training, and dates.

The first two parts round separately. Bands start at 50 for partial, 70 for good and 85 for strong. Estimated gains treat each suggestion independently. Scores describe overlap with this text under these rules. Employer screening criteria, layout, meaning, years of experience and candidate rankings require separate judgement. The letter reuses selected first-person or past-tense CV statements. Remove any misleading reuse or placeholders before applying.

## Source and testing

- `dist/index.html` and `dist/style.css` contain the responsive form and report layout.
- `dist/engine.js` exposes `CVEngine.analyse(cv, job)` and `CVEngine.letter(report, details)`. The inputs and result objects separate text analysis from the interface.
- `dist/letter.js` selects CV evidence, suggests future contributions and reviews the text with `CVEngine.reviewLetter(text, report, details)`. Load it before the engine when using the browser files directly.
- `dist/app.js` handles the views, validation, report navigation, local saves and exports.
- `dist/word.js` maps text edits back to paragraphs and text runs. It verifies the edited text before export and retains unchanged file parts. The bundled Word library exposes its JSZip and SAX readers for this feature.
- `dist/documents.js` reads files locally and produces CVs and Word cover letters. The reader uses PDF.js for PDF, the bundled JSZip and SAX libraries for DOCX, and TextDecoder for TXT.
- `dist/pdf.js` reconstructs words, paragraphs and columns from page coordinates and creates new PDFs with the bundled pdf-lib 1.17.1. The export never retains the old PDF as a hidden layer.
- `dist/lib/` contains the browser libraries, fonts and licence notices. Icons are from Lucide.
- `test.cjs` exercises the scoring, aliases, examples, input errors and Word export. It also runs the standalone scripts in an isolated JavaScript context with simulated form controls and no network, module loader or native decompressor. Run `node --test test.cjs` with Node.js 24 or newer.

Reports are kept in memory until explicitly saved. Saved reports include the original DOCX when supplied. The report and the file stay in localStorage in the current browser profile. Storage limits may prevent large reports from being saved. Word downloads still work without saving. Shared machines, private browsing, moving the standalone file or clearing site data can affect access. Remove saved copies through **Saved**. The light or dark theme preference is stored separately.
