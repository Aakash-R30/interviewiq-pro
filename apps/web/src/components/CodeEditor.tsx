import Editor from '@monaco-editor/react';

export default function CodeEditor({
  language,
  value,
  onChange,
}: {
  language: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Editor
      height="100%"
      language={language}
      theme="vs-dark"
      value={value}
      onChange={(val) => onChange(val ?? '')}
      loading={
        <div className="h-full w-full flex items-center justify-center bg-slate-950 text-slate-300 text-xs">
          Initializing Monaco Code Editor...
        </div>
      }
      options={{ minimap: { enabled: false }, fontSize: 13, automaticLayout: true }}
    />
  );
}
