interface CodeBlockProps {
  code: string;
  language?: string;
}

export function CodeBlock({ code, language }: CodeBlockProps) {
  return (
    <div className="pg-code-wrap">
      {language ? <span className="pg-code-lang">{language}</span> : null}
      <pre className="pg-code">
        <code>{code}</code>
      </pre>
    </div>
  );
}
