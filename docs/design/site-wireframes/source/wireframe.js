// Draws each page's structure (written once, in a <template>) into every frame that names it.
//
// - Shared parts (the global header and footer) are written once here and drawn wherever a page
//   places <div data-part="header"> or <div data-part="footer">. A frame's data-lang ("en" or
//   "ar") decides which language the switch offers. A header slot with data-open="product" draws
//   Product's button open, for a sheet that draws its panel under it.
// - A frame may name a state: parts marked data-when="<state> ..." are drawn only in those
//   states, and parts marked data-unless="<state> ..." are left out in those states. The default
//   state is "ready".
//
// Nothing here is part of the site; it only lays out the drawing. Every string drawn is a
// constant written in this file or in the sheet's own markup; nothing comes from outside.

const otherLanguage = (lang) => (lang === "ar" ? "English" : "العربية");

const parts = {
  header: (lang, slot) => `
    <header class="hdr" aria-label="Global header">
      <span class="n mark">G1</span>
      <span class="logo">Eulen <small class="lbl" style="display:inline;margin-inline-start:4px">&rarr; Home</small></span>
      <nav class="navlinks wide-only" aria-label="Primary">
        <span class="trigger${slot.dataset.open === "product" ? " open" : ""}">Product</span><span class="link">Pricing</span><span class="link">Institutions</span>
      </nav>
      <span class="grow"></span>
      <span class="link wide-only" lang="${lang === "ar" ? "en" : "ar"}">${otherLanguage(lang)}</span>
      <span class="link wide-only out">Sign in</span>
      <span class="btn sm primary out">Start free</span>
      <span class="btn sm narrow-only"><span class="icon" style="inline-size:16px;block-size:16px"></span>Menu</span>
    </header>`,
  footer: (lang) => `
    <footer class="ftr">
      <span class="n mark">G2</span>
      <div class="cols">
        <div class="stack sm"><b>Eulen</b><span class="link">Product</span><span class="link">Pricing</span><span class="link">Institutions</span></div>
        <div class="stack sm"><b>Company</b><span class="link">About</span><span class="link">Contact (email)</span></div>
        <div class="stack sm"><b>Trust</b><span class="link">Privacy and security</span><span class="link">Privacy policy</span><span class="link">Terms</span></div>
        <div class="stack sm"><b>Language</b><span class="link" lang="${lang === "ar" ? "en" : "ar"}">${otherLanguage(lang)}</span><span class="link out">Sign in</span></div>
      </div>
      <div class="box signature">Signature band: the name at full width, with Eulen on it (visual treatment, doc 39)</div>
      <div class="actions" style="margin-block-start:28px;justify-content:space-between">
        <span>&copy; year &middot; company name</span>
        <span class="box dash" style="padding:4px 8px">social links, if any (open)</span>
      </div>
    </footer>`,
};

for (const frame of document.querySelectorAll(".frame[data-use]")) {
  const template = document.getElementById(frame.dataset.use);
  if (!(template instanceof HTMLTemplateElement)) throw new Error(`No template #${frame.dataset.use}`);
  frame.append(template.content.cloneNode(true));
  const lang = frame.dataset.lang ?? "en";
  for (const slot of frame.querySelectorAll("[data-part]")) {
    const draw = parts[slot.dataset.part];
    if (!draw) throw new Error(`No part ${slot.dataset.part}`);
    slot.outerHTML = draw(lang, slot);
  }
  const state = frame.dataset.state ?? "ready";
  for (const part of frame.querySelectorAll("[data-when]")) {
    if (!part.dataset.when.split(" ").includes(state)) part.remove();
  }
  for (const part of frame.querySelectorAll("[data-unless]")) {
    if (part.dataset.unless.split(" ").includes(state)) part.remove();
  }
  // In a right-to-left frame the layout mirrors, but the labels are English notes for the
  // reader of the drawing: each is isolated left to right so its punctuation stays in place,
  // while the line it sits on still starts at the right.
  if (frame.dir === "rtl") {
    const walker = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT);
    const latin = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (/[A-Za-z]/.test(node.data) && node.parentElement?.closest("[lang='ar']") === null) latin.push(node);
    }
    for (const node of latin) {
      const isolate = document.createElement("bdi");
      isolate.dir = "ltr";
      node.replaceWith(isolate);
      isolate.append(node);
    }
  }
}
document.documentElement.dataset.drawn = "true";
