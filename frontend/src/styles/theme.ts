export const theme = {
  colors: {
    background: "#020208",
    panel: "rgba(5, 9, 18, 0.76)",
    panelStrong: "rgba(8, 16, 28, 0.92)",
    line: "rgba(132, 246, 255, 0.24)",
    text: "#f4fbff",
    muted: "#8ba7b6",
    cyan: "#33f6ff",
    magenta: "#ff4fd8",
    purple: "#9e6bff",
    green: "#52ffb8",
    amber: "#ffd166",
    red: "#ff4d6d",
  },
  radius: {
    panel: "8px",
    small: "6px",
  },
  shadow: {
    panel: "0 0 28px rgba(51, 246, 255, 0.14)",
  },
};

export type AppTheme = typeof theme;
