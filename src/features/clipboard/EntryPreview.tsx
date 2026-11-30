import { useEffect, useState } from 'react';
import { FileText, Image as ImageIcon } from 'lucide-react';
import { api } from '@/services/tauri';
import type { Entry } from '@/types';
import { highlightCode, prettyPrintJson } from '@/utils/highlight';
import { formatBytes } from '@/utils/format';

interface Props {
  entry: Entry;
  lineWrap?: boolean;
  developerMode?: boolean;
}

export function EntryPreview({ entry, lineWrap = false, developerMode = true }: Props) {
  if (entry.contentType === 'image') {
    return <ImagePreview entry={entry} />;
  }

  if (entry.contentType === 'file') {
    return <FilePreview entry={entry} />;
  }

  if (entry.contentType === 'code' && !developerMode) {
    return (
      <div className="detail-preview">
        <pre style={{ whiteSpace: lineWrap ? 'pre-wrap' : 'pre' }}>{entry.content}</pre>
      </div>
    );
  }

  if (entry.contentType === 'code') {
    const formatted = prettyPrintJson(entry.content) ?? entry.content;
    const html = highlightCode(formatted, entry.language ?? (prettyPrintJson(entry.content) ? 'json' : null));
    return (
      <div className="detail-preview">
        <pre
          className="hljs"
          style={{ whiteSpace: lineWrap ? 'pre-wrap' : 'pre' }}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    );
  }

  return (
    <div className="detail-preview">
      <div className="plain-text">{entry.content}</div>
    </div>
  );
}

function ImagePreview({ entry }: { entry: Entry }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setDataUrl(null);
    setFailed(false);
    api
      .getEntryImage(entry.id)
      .then((url) => {
        if (!cancelled) {
          if (url) setDataUrl(url);
          else setFailed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [entry.id]);

  return (
    <div className="detail-preview">
      {dataUrl ? (
        <img src={dataUrl} alt={entry.title ?? 'Clipboard image'} />
      ) : (
        <div className="plain-text">
          <ImageIcon size={16} /> {failed ? 'Image unavailable' : 'Loading image'}
        </div>
      )}
    </div>
  );
}

function FilePreview({ entry }: { entry: Entry }) {
  let paths: string[] = [];
  try {
    const parsed: unknown = JSON.parse(entry.content);
    if (Array.isArray(parsed)) paths = parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    paths = [entry.content];
  }
  return (
    <div className="detail-preview">
      <div className="plain-text">
        {paths.map((path) => (
          <div key={path} className="file-row">
            <FileText size={16} />
            <span style={{ wordBreak: 'break-all' }}>{path}</span>
          </div>
        ))}
        <div className="file-total">{formatBytes(entry.byteSize)} referenced</div>
      </div>
    </div>
  );
}
