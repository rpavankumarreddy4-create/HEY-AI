# HEY AI

Local text chat for one person. The frontend is in public/ and the Node.js backend is server.mjs. No npm packages are needed.

## Run on Windows

1. Install Node.js LTS (22 or newer) from https://nodejs.org/ and restart VS Code.
2. Right-click the ZIP, choose Extract All, then Extract.
3. In VS Code choose File > Open Folder and select the HEY AI folder containing server.mjs.
4. Choose Terminal > New Terminal. Type node server.mjs and press Enter.
5. Leave that terminal open. Visit http://127.0.0.1:3000 in Chrome or Edge. Opening index.html directly will not connect to the server.
6. Select Test a login and press Enter. Without a key, you should see a sample reply. Click New chat, then select the previous chat in the sidebar. Refresh to check that the conversation is still there.
7. Press Ctrl+C in the terminal to stop the server.

If Node is missing, reopen VS Code after installation. If the port is busy, stop the earlier server first.

## Enable live replies

1. Set up API billing at https://platform.openai.com/ and create a key at https://platform.openai.com/api-keys. API usage is billed separately from ChatGPT.
2. In VS Code, copy .env.example in the project folder. Rename the copy to .env next to server.mjs.
3. Paste your key immediately after OPENAI_API_KEY= and save. Keep the key private. Never put it in public/, screenshots, chat messages or a shared ZIP.
4. Restart the server and refresh the browser. The model name replaces Offline demo when a key is configured. Start a new chat and send a message to check access. If needed change OPENAI_MODEL in .env to a streaming Responses API text model available to your account. Existing environment variables take precedence over .env.

## Privacy and scope

Conversations stay in this browser's local storage until deleted or cleared. Anyone using that browser profile can read them. In live mode, up to 21 recent message entries in the current chat are sent to OpenAI per request, including prior demo messages if you reuse a chat. The server requests store=false. Avoid sensitive information. Stop interrupts streaming, but API usage may still be billed.

This local app has no user accounts, ChatGPT history sync, attachments, voice, image generation or web search. Keep it on the loopback address. Do not expose the server publicly.

## Tests

Stop the app, then run node --test test.mjs. The test uses a simulated OpenAI endpoint and requires no API credit. See https://developers.openai.com/api/docs/quickstart for API guidance.
