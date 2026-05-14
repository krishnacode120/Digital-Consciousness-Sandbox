import { createGlobalStyle } from "styled-components";

export const GlobalStyle = createGlobalStyle`
  * {
    box-sizing: border-box;
    scrollbar-color: rgba(51, 246, 255, 0.38) transparent;
    scrollbar-width: thin;
  }

  *::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }

  *::-webkit-scrollbar-track {
    background: rgba(255, 255, 255, 0.02);
  }

  *::-webkit-scrollbar-thumb {
    border-radius: 999px;
    background: rgba(51, 246, 255, 0.32);
  }

  html,
  body,
  #root {
    width: 100%;
    height: 100%;
    margin: 0;
    overflow: hidden;
    background: #020208;
  }

  body {
    font-family:
      "Inter", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    color: \${({ theme }) => theme.colors.text};
    letter-spacing: 0;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  code, pre, .mono {
    font-family: "JetBrains Mono", ui-monospace, "Cascadia Code", "Fira Code", monospace;
  }

  button,
  input {
    font: inherit;
  }

  button {
    border: 0;
  }

  ::selection {
    background: rgba(51, 246, 255, 0.32);
  }
`;
