import { Tabs } from "@/components/Tabs";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-10 sm:py-16">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Store files as chess games</h1>
        <p className="max-w-prose text-muted">
          Every move in these games is chosen by your file&apos;s data. Save the games on chess.com, then bring
          them back here to get the file.
        </p>
      </header>
      <Tabs />
      <footer className="border-t border-line pt-4 text-sm text-muted">
        Everything runs in your browser and nothing is uploaded. Files are not encrypted: anyone who has the
        games can decode them.
      </footer>
    </main>
  );
}
