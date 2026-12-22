import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/grenze/600.css";
import "@fontsource/grenze/700.css";
import "./styles.css";
import { render } from "preact";
import { App } from "./App.tsx";

const root = document.getElementById("root");
if (root) render(<App />, root);
