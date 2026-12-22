import React from 'react';
import { motion } from 'motion/react';
import { ArrowUp, DownloadSimple, FilePdf } from '@phosphor-icons/react';
import { asset } from './assets.js';
import { getStrings } from './i18n.js';
import { LogoBrand } from './VikingChrome.jsx';

export const RULES = getStrings('ru').rulesSection.cards;

function triggerPdfDownload(pdfUrl, downloadName) {
  if (pdfUrl.startsWith('data:')) {
    const [header, b64] = pdfUrl.split(',');
    const mimeMatch = header.match(/data:([^;]+)/);
    const mime = mimeMatch ? mimeMatch[1] : 'application/pdf';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: mime });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = downloadName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    return;
  }
  const a = document.createElement('a');
  a.href = pdfUrl;
  a.download = downloadName;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function Footer({ lang = 'ru' }) {
  const rs = getStrings(lang).rulesSection;
  const pdfUrl = asset(rs.pdfFile);

  return (
    <footer id="rules">
      <div className="footer-content shell">
        <div className="rules-hero-card">
          <div className="rules-hero-art" aria-hidden="true">
            <img src={asset('rules-relic-board.webp')} alt="" loading="lazy" />
          </div>
          <div className="rules-hero-inner">
            <div className="rules-hero-top">
              <img className="rules-logotype" src={asset('logo-wordmark.webp')} alt="" aria-hidden="true" loading="lazy" />
              <h2 id="rules-title">{rs.title}</h2>
              <p className="rules-subtitle">{rs.subtitle}</p>
            </div>
            <p className="rules-intro">{rs.intro}</p>
          </div>
        </div>

        <div className="rules-section-plaque" aria-label={rs.basicBadge}>
          <span className="rules-plaque-line" aria-hidden="true" />
          <span className="rules-plaque-pill">{rs.basicBadge}</span>
          <span className="rules-plaque-line" aria-hidden="true" />
        </div>

        <div className="rules-folio-grid">
          {rs.cards.map((rule, idx) => (
            <motion.article
              key={rule.num}
              className="rule-folio-tile"
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="rule-folio-art">
                <img src={asset(rule.art)} alt={rule.title} loading="lazy" />
              </div>
              <div className="rule-folio-head">
                <h3>{rule.title}</h3>
              </div>
              <p className="rule-folio-body">{rule.body}</p>
              <p className="rule-folio-note">
                <b>{rs.important}</b> {rule.note}
              </p>
            </motion.article>
          ))}
        </div>

        <section className="extended-rules-block" aria-labelledby="extended-rules-heading">
          <div className="extended-rules-art" aria-hidden="true">
            <img src={asset('codex-runestone.webp')} alt="" loading="lazy" />
          </div>
          <div className="extended-rules-content">
            <span className="rules-plaque-pill is-compact">{rs.extendedBadge}</span>
            <h3 id="extended-rules-heading">{rs.extendedTitle}</h3>
            <p>{rs.extendedDesc}</p>
          </div>
          <div className="extended-rules-action">
            <a
              href={pdfUrl}
              download={rs.pdfDownloadName}
              className="extended-pdf-btn"
              onClick={(e) => {
                if (pdfUrl.startsWith('data:')) {
                  e.preventDefault();
                  triggerPdfDownload(pdfUrl, rs.pdfDownloadName);
                }
              }}
            >
              <FilePdf size={20} weight="duotone" aria-hidden="true" />
              <span>{rs.downloadBtn}</span>
              <DownloadSimple size={17} weight="bold" aria-hidden="true" />
            </a>
          </div>
        </section>
      </div>

      <div className="footer-tail shell">
        <LogoBrand small />
        <a
          href="#top"
          className="back-to-top"
          onClick={(e) => {
            e.preventDefault();
            const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
          }}
        >
          {rs.backToTop} <ArrowUp size={15} aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}
