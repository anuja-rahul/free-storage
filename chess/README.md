# Chess storage

Turns a small file into chess games and back. Each move is chosen by the file's data, so a game holds 86 bytes of it.

```bash
npm install
npm run dev
```

1. Drop a file on the page and download or copy the games.
2. Paste them into a Game Collection on chess.com.
3. To get the file back, export the games as PGN and drop them on the "Chess to file" tab. Order does not matter, but every game is needed.

**Limits:** 100 games per file, which is about 8 KB after compression, and 1 MB before compression.

**Not encrypted:** anyone who has the games can decode them.

**Not yet tested:** a full round trip through chess.com. Keep your original files.
