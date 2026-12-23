import { ImageResponse } from "next/og";

export const alt = "LançaQi: da quilometragem ao fechamento da quinzena, sem planilha.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const AZUL = "#006fa1";
const PARADAS = ["Lançar", "Aprovar", "Fechar", "Pagar"];

/** Imagem de compartilhamento: a marca, a frase da landing e a rota de quatro paradas. */
export default function ImagemSocial() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#f8fafc",
          color: "#0f1a2e",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 68,
              height: 68,
              borderRadius: 18,
              background: AZUL,
            }}
          >
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2">
              <path d="M18 8c0 3.613-3.869 7.429-5.393 8.795a1 1 0 0 1-1.214 0C9.87 15.429 6 11.613 6 8a6 6 0 0 1 12 0" />
              <circle cx="12" cy="8" r="2" />
              <path d="M8.714 14h-3.71a1 1 0 0 0-.948.683l-2.004 6A1 1 0 0 0 3 22h18a1 1 0 0 0 .948-1.316l-2-6a1 1 0 0 0-.949-.684h-3.712" />
            </svg>
          </div>
          LançaQi
        </div>

        <div style={{ display: "flex", fontSize: 76, lineHeight: 1.1, letterSpacing: -2 }}>
          Da quilometragem ao fechamento da quinzena, sem planilha.
        </div>

        <div style={{ display: "flex", alignItems: "center" }}>
          {PARADAS.map((parada, i) => (
            <div key={parada} style={{ display: "flex", alignItems: "center" }}>
              {i > 0 && (
                <div
                  style={{
                    width: 72,
                    margin: "0 20px",
                    borderTop: `4px dashed ${AZUL}`,
                    opacity: 0.45,
                  }}
                />
              )}
              <div
                style={{ width: 22, height: 22, borderRadius: 11, background: AZUL, marginRight: 14 }}
              />
              <div style={{ display: "flex", fontSize: 32 }}>{parada}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
