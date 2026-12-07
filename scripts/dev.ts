import { createServer, preview } from "vite";
import server from "../netlify/server/index.ts";

const lan = process.argv.includes("--lan");
const port = Number(process.env.GIFT_HEIST_PORT ?? (lan ? 4173 : 5173));
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
if (!address || typeof address === "string") throw new Error("No backend port");
const options = {
  host: lan ? "0.0.0.0" : "127.0.0.1",
  port,
  strictPort: true,
  proxy: { "/api": { target: "http://127.0.0.1:" + address.port, ws: true } },
};
if (lan) {
  const site = await preview({ preview: options });
  site.printUrls();
} else {
  const vite = await createServer({ server: options });
  await vite.listen();
  vite.printUrls();
}
