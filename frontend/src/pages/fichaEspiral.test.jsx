import { freshProtocolSheet } from "../data/protocoloDarkness";
import { prepareTokenImage } from "../services/imageCompression";
import { externalizarImagens } from "../services/mediaStorage";
import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { salvarPaletaFicha, PALETA_CLARA } from "../utils/playerAppearance";
import FichaEspiral from "./fichaEspiral";
import { buscarPersonagem } from "../services/personagemApi";
import DialogoGlobal from "../components/ui/DialogoGlobal";
import { listarCampanhasDaFicha } from "../services/mesaApi";
import { freshSheet } from "../data/espiral";
jest.mock("../services/imageCompression", () => ({
  ...jest.requireActual("../services/imageCompression"),
  prepareTokenImage: jest.fn(),
}));
jest.mock("../services/mediaStorage", () => ({
  ...jest.requireActual("../services/mediaStorage"),
  externalizarImagens: jest.fn((value) => Promise.resolve(value)),
}));
jest.mock("../services/mesaApi", () => ({ listarCampanhasDaFicha: jest.fn() }));

jest.mock("../services/personagemApi", () => ({ buscarPersonagem: jest.fn() }));

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, "", "/");
  jest.clearAllMocks();
});

test("abre a ficha compartilhada em um navegador sem cópia local", async () => {
  window.history.replaceState({}, "", "/?sistema=espiral&ficha=5258881");
  buscarPersonagem.mockResolvedValueOnce({
    ...freshSheet(),
    name: "Maya compartilhada",
    sistema: "espiral",
    espiralId: "5258881",
  });
  render(<FichaEspiral />);
  expect(buscarPersonagem).toHaveBeenCalledWith("espiral_5258881");
  await waitFor(() =>
    expect(
      JSON.parse(localStorage.getItem("espiral:sheet:v1:5258881")).name,
    ).toBe("Maya compartilhada"),
  );
  expect(
    screen.queryByText("ADAPTAÇÃO DARKNESS → ESPIRAL"),
  ).not.toBeInTheDocument();
});

test.each([
  [4, "Sucesso com consequência"],
  [5, "Sucesso"],
  [7, "Sucesso excepcional"],
])(
  "sobrevivência remove uma falha e mostra verde em %s / %s",
  async (difficulty, outcome) => {
    const sheet = freshSheet();
    sheet.integrity = 0;
    sheet.failures = 2;
    sheet.attributes.pulso = 5;
    sheet.resources["Propósito"] = 0;
    localStorage.setItem("espiral:sheet:v1:principal", JSON.stringify(sheet));
    Object.defineProperty(window, "crypto", {
      configurable: true,
      value: {
        getRandomValues: (array) => {
          array[0] = difficulty - 1;
          return array;
        },
      },
    });
    render(<FichaEspiral />);
    fireEvent.click(
      screen.getByRole("button", {
        name: "Rolar sobrevivência: Pulso + Propósito",
      }),
    );
    const dialog = screen.getByRole("dialog", { name: "Pulso + Propósito" });
    await waitFor(() => expect(dialog).toHaveClass("es-survival-success"));
    expect(
      within(dialog).getByRole("heading", { name: outcome, exact: true }),
    ).toBeInTheDocument();
    expect(
      JSON.parse(localStorage.getItem("espiral:sheet:v1:principal")).failures,
    ).toBe(1);
  },
);

test.each([
  [2, "Falha"],
  [0, "Falha grave"],
])(
  "sobrevivência com dado %s soma uma falha e destaca %s",
  async (value, outcome) => {
    const sheet = freshSheet();
    sheet.integrity = 0;
    sheet.resources["Propósito"] = 0;
    sheet.failures = 0;
    localStorage.setItem("espiral:sheet:v1:principal", JSON.stringify(sheet));
    Object.defineProperty(window, "crypto", {
      configurable: true,
      value: {
        getRandomValues: (array) => {
          array[0] = value;
          return array;
        },
      },
    });
    render(<FichaEspiral />);
    fireEvent.click(
      screen.getByRole("button", {
        name: "Rolar sobrevivência: Pulso + Propósito",
      }),
    );
    const dialog = screen.getByRole("dialog", { name: "Pulso + Propósito" });
    await waitFor(() => expect(dialog).toHaveClass("es-survival-failed"));
    expect(
      within(dialog).getByRole("heading", { name: outcome, exact: true }),
    ).toBeInTheDocument();
    if (outcome === "Falha grave")
      expect(dialog).toHaveClass("es-survival-rupture");
    expect(
      JSON.parse(localStorage.getItem("espiral:sheet:v1:principal")).failures,
    ).toBe(1);
  },
);

test("falhas de sobrevivência aparecem ao lado da Integridade somente quando zerada", () => {
  const sheet = freshSheet();
  sheet.integrity = 1;
  localStorage.setItem("espiral:sheet:v1:principal", JSON.stringify(sheet));
  render(<FichaEspiral />);
  expect(
    screen.queryByRole("button", { name: "Aumentar Falhas de sobrevivência" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Diminuir Integridade" }));
  const increase = screen.getByRole("button", {
    name: "Aumentar Falhas de sobrevivência",
  });
  fireEvent.click(increase);
  expect(
    JSON.parse(localStorage.getItem("espiral:sheet:v1:principal")).failures,
  ).toBe(1);
  fireEvent.click(screen.getByRole("button", { name: "Aumentar Integridade" }));
  expect(
    screen.queryByRole("button", { name: "Aumentar Falhas de sobrevivência" }),
  ).toBeNull();
});

test("Sanidade e Esperança mudam o estado visual na metade, abaixo e em zero", () => {
  render(<FichaEspiral />);
  for (const resource of ["Sanidade", "Esperança"]) {
    const marker = (number) =>
      screen.getByRole("button", {
        name: `${resource} ${number}`,
        exact: true,
      });
    const panel = marker(1).closest(".hero-vital");
    fireEvent.click(marker(6));
    expect(panel).toHaveAttribute("data-state", "half");
    fireEvent.click(marker(4));
    expect(panel).toHaveAttribute("data-state", "low");
    fireEvent.click(marker(1));
    expect(panel).toHaveAttribute("data-state", "empty");
    fireEvent.click(marker(10));
    expect(panel).toHaveAttribute("data-state", "stable");
  }
});

test("rolagem de dano do jogador mostra a lesão no resultado", async () => {
  const sheet = freshSheet();
  sheet.weapons = [
    { id: "test-weapon", name: "Pistola de teste", damage: "1d6+10" },
  ];
  localStorage.setItem("espiral:sheet:v1:principal", JSON.stringify(sheet));
  Object.defineProperty(window, "crypto", {
    configurable: true,
    value: {
      getRandomValues: (array) => {
        array[0] = 0;
        return array;
      },
    },
  });
  render(<FichaEspiral />);
  expect(
    screen.queryByRole("button", { name: "Rolar dano de Pistola de teste" }),
  ).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Ver arma Pistola de teste 1" }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Rolar dano de Pistola de teste" }),
  );
  expect(
    await screen.findByRole("heading", { name: "Lesão Crítica" }),
  ).toBeInTheDocument();
});

test("dano desconta apenas Impacto, registra gravidade por região e não cura ao remover", () => {
  render(<FichaEspiral />);
  fireEvent.click(screen.getByRole("button", { name: /Corpo & marcas/ }));
  fireEvent.click(
    screen.getByRole("button", { name: "Selecionar Braço esquerdo, saudável" }),
  );
  fireEvent.change(screen.getByLabelText("Dano rolado"), {
    target: { value: "18" },
  });
  fireEvent.change(screen.getByLabelText("Proteção aplicada"), {
    target: { value: "3" },
  });
  fireEvent.change(screen.getByLabelText("Redução por outros efeitos"), {
    target: { value: "2" },
  });
  fireEvent.click(
    screen.getByLabelText("Sangramento confirmado neste ferimento"),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Aplicar dano e registrar lesão" }),
  );
  const saved = () =>
    JSON.parse(localStorage.getItem("espiral:sheet:v1:principal"));
  expect(saved().integrity).toBe(22);
  expect(saved().injuries[0]).toMatchObject({
    impact: 13,
    severity: "Catastrófica",
    region: "Braço esquerdo",
    bleeding: true,
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Remover lesão em Braço esquerdo" }),
  );
  expect(saved().integrity).toBe(22);
  expect(saved().injuries).toHaveLength(0);
});

test("dado clicável rola dados extras temporários sem alterar a categoria", async () => {
  let dieIndex = 0;
  Object.defineProperty(window, "crypto", {
    configurable: true,
    value: {
      getRandomValues: (array) => {
        array[0] = [2, 4][dieIndex++ % 2];
        return array;
      },
    },
  });
  const view = render(<FichaEspiral />);
  expect(screen.queryByLabelText("Estágio de Pulso")).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Adicionar dado temporário de Pulso" }),
  );
  expect(
    screen.getByRole("button", { name: "Restaurar um dado de Pulso" }),
  ).toHaveTextContent("×2");
  fireEvent.click(screen.getByRole("button", { name: "Rolar somente Pulso" }));
  const dialog = screen.getByRole("dialog", {
    name: "Pulso · somente atributo",
  });
  expect(
    within(dialog).getByText("Pulso · somente atributo"),
  ).toBeInTheDocument();
  expect(within(dialog).getByText("ROLAGEM DE ATRIBUTO")).toBeInTheDocument();
  expect(await within(dialog).findByText("Maior dado")).toBeInTheDocument();
  expect(dialog.querySelector("strong")).toHaveTextContent("5");
  expect(within(dialog).queryByText("Rolagem de dano")).toBeNull();
  expect(within(dialog).queryByText("Dano total")).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Restaurar um dado de Pulso" }),
  ).toBeNull();
  expect(
    JSON.parse(localStorage.getItem("espiral:sheet:v1:principal")).attributes
      .pulso,
  ).toBe(2);
  view.unmount();
});

test("ficha antiga sem Investigação recupera grau zero e rola um dado válido", async () => {
  const sheet = {
    ...freshSheet(),
    name: "Maya",
    attributes: { pulso: 4 },
    resources: { Armas: 2 },
  };
  localStorage.setItem("espiral:sheet:v1:principal", JSON.stringify(sheet));
  Object.defineProperty(window, "crypto", {
    configurable: true,
    value: {
      getRandomValues: (array) => {
        array[0] = 0;
        return array;
      },
    },
  });
  const onRoll = jest.fn();
  render(<FichaEspiral onRoll={onRoll} />);
  expect(
    screen.getByRole("button", {
      name: "Adicionar grau temporário a Investigação",
    }),
  ).toHaveTextContent("0 · Sem preparo");
  fireEvent.click(screen.getByRole("button", { name: "Rolar Investigação" }));
  fireEvent.click(
    within(screen.getByRole("dialog", { name: "Investigação" })).getByRole(
      "button",
      { name: /Pulso/ },
    ),
  );
  fireEvent.click(
    screen.getByRole("button", { name: /Rolar Pulso \+ Investigação/ }),
  );
  await waitFor(() => expect(onRoll).toHaveBeenCalled());
  const result = onRoll.mock.calls[0][0];
  expect(result.dice).toEqual([1]);
  expect(Number.isFinite(result.best)).toBe(true);
  expect(Number.isFinite(result.margin)).toBe(true);
  expect(document.body).not.toHaveTextContent("Infinity");
});

test("rolagem consome pressão e exibe o resultado", () => {
  Object.defineProperty(window, "crypto", {
    configurable: true,
    value: {
      getRandomValues: (array) => {
        array[0] = 0;
        return array;
      },
    },
  });
  render(<FichaEspiral />);
  fireEvent.change(screen.getByLabelText("Dados de Pressão", { exact: true }), {
    target: { value: "2" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Rolar Investigação" }));
  fireEvent.click(
    screen.getByRole("button", { name: /Rolar Sentido \+ Investigação/ }),
  );
  expect(
    screen.getByRole("spinbutton", { name: "Dados de Pressão" }),
  ).toHaveValue(0);
  expect(
    screen.getByRole("heading", { name: "Falha grave" }),
  ).toBeInTheDocument();
  expect(screen.getByText("Crise")).toBeInTheDocument();
  jest.restoreAllMocks();
});

test("identidade e anotações podem ser editadas", () => {
  render(<FichaEspiral />);
  fireEvent.click(screen.getByRole("button", { name: /Editar identidade/ }));
  fireEvent.change(screen.getByLabelText("Nome do personagem"), {
    target: { value: "Helena" },
  });
  expect(
    screen.getByRole("link", { name: /ESPIRAL Helena/ }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Anotações/ }));
  fireEvent.change(screen.getByLabelText("Seu motivo para continuar"), {
    target: { value: "Encontrar respostas." },
  });
  expect(
    JSON.parse(localStorage.getItem("espiral:sheet:v1:principal")).purpose,
  ).toBe("Encontrar respostas.");
});

test("oferece tela inicial quando a ficha não veio do Darkness", () => {
  render(<FichaEspiral />);
  expect(
    screen.getByRole("button", { name: /Ir para tela inicial/ }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Trocar foto")).toHaveAttribute("type", "file");
});

test("identifica a ficha Darkness vinculada", () => {
  localStorage.setItem(
    "espiral:sheet:v1:principal",
    JSON.stringify({
      version: 1,
      migratedFrom: "darkness",
      migratedFromId: "mara-01",
    }),
  );
  render(<FichaEspiral />);
  expect(
    screen.getByRole("button", { name: /Abrir ficha Darkness/ }),
  ).toBeInTheDocument();
});

test("carrega a adaptação criada com o identificador anterior", () => {
  window.history.replaceState({}, "", "/?ficha=121212");
  localStorage.setItem(
    "espiral:sheet:v1:darkness-121212",
    JSON.stringify({
      version: 1,
      name: "L",
      migratedFrom: "darkness",
      migratedFromId: "121212",
    }),
  );
  render(<FichaEspiral />);
  expect(screen.getByRole("link", { name: /ESPIRAL L/ })).toBeInTheDocument();
});

test("vincula automaticamente uma ficha Darkness ao abrir pelo código", async () => {
  window.history.replaceState({}, "", "/?ficha=121212");
  buscarPersonagem.mockResolvedValue({
    nome: "L",
    fichaId: "121212",
    atributos: {
      forca: 30,
      fonitude: 20,
      inteligencia: 10,
      reflexos: 10,
      vontade: 10,
    },
    inventario: [],
  });
  render(
    <React.StrictMode>
      <DialogoGlobal />
      <FichaEspiral />
    </React.StrictMode>,
  );
  await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
  fireEvent.change(screen.getByLabelText("Referência para Pulso"), {
    target: { value: "forca" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continuar →" }));
  fireEvent.click(screen.getByRole("button", { name: "Continuar →" }));
  fireEvent.change(screen.getByLabelText("Grau de Controle Mental"), {
    target: { value: "1" },
  });
  fireEvent.change(screen.getByLabelText("Grau de Propósito"), {
    target: { value: "1" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continuar →" }));
  fireEvent.change(screen.getByLabelText("Vertente da adaptação"), {
    target: { value: "Adaptável" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Salvar e abrir Espiral ↗" }),
  );
  await waitFor(() =>
    expect(screen.getByRole("link", { name: /ESPIRAL L/ })).toBeInTheDocument(),
  );
  expect(
    screen.getByRole("button", { name: /Abrir ficha Darkness/ }),
  ).toBeInTheDocument();
});

test("graus temporários acumulam no recurso e expiram após as rolagens", async () => {
  render(
    <>
      <DialogoGlobal />
      <FichaEspiral />
    </>,
  );

  fireEvent.click(
    screen.getByRole("button", { name: "Adicionar grau temporário a Armas" }),
  );
  await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
  fireEvent.change(within(screen.getByRole("dialog")).getByRole("textbox"), {
    target: { value: "1" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Aplicar grau" }));

  await waitFor(() =>
    expect(screen.getByText(/\+1 TEMP\. · 1 teste/)).toBeInTheDocument(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Rolar Armas" }));
  fireEvent.click(
    screen.getByRole("button", { name: /Rolar Sentido \+ Armas/ }),
  );

  await waitFor(() =>
    expect(screen.queryByText(/\+1 TEMP\./)).not.toBeInTheDocument(),
  );
});

test("personaliza e preserva as cores da ficha", () => {
  const view = render(<FichaEspiral />);
  fireEvent.click(screen.getByRole("button", { name: /Personalização/ }));
  fireEvent.change(screen.getByLabelText("Cor primária"), {
    target: { value: "#ff0000" },
  });

  expect(view.container.querySelector(".espiral-app")).toHaveStyle({
    "--es-accent": "#ff0000",
  });
  expect(
    JSON.parse(localStorage.getItem("espiral:sheet:v1:principal")).temaFicha
      .primaria,
  ).toBe("#ff0000");
});

test("aplicar paleta da biblioteca atualiza uma ficha ESPIRAL já aberta e preserva recursos", async () => {
  const ficha = { ...freshSheet(), name: "Maya", sanity: 7, hope: 6 };
  localStorage.setItem("espiral:sheet:v1:principal", JSON.stringify(ficha));
  const view = render(<FichaEspiral />);
  await act(async () => {
    await salvarPaletaFicha(
      { id: "principal", sistema: "espiral" },
      { ...PALETA_CLARA, primaria: "#ff0000" },
    );
  });
  const raiz = view.container.querySelector(".espiral-app");
  expect(raiz).toHaveStyle({
    "--es-accent": "#ff0000",
    "--es-bg": "#ffffff",
    "--es-surface": "#f0f0f0",
    "--es-text": "#151515",
    "--es-line": "#b8b8b8",
  });
  const salva = JSON.parse(localStorage.getItem("espiral:sheet:v1:principal"));
  expect(salva.sanity).toBe(7);
  expect(salva.hope).toBe(6);
  expect(salva.name).toBe("Maya");
});
test("bloqueia entrada no tabletop sem corpo inteiro mesmo com foto de perfil", () => {
  localStorage.setItem(
    "espiral:sheet:v1:principal",
    JSON.stringify({
      ...freshSheet(),
      profileImage: "https://example.com/portrait.png",
    }),
  );
  render(<FichaEspiral />);
  listarCampanhasDaFicha.mockClear();
  fireEvent.click(screen.getByRole("button", { name: "Entrar no tabletop" }));
  const dialog = screen.getByRole("dialog", { name: "Entrar no tabletop" });
  expect(within(dialog).getByRole("alert")).toHaveTextContent(
    "Falta a imagem de corpo inteiro",
  );
  expect(listarCampanhasDaFicha).not.toHaveBeenCalled();
  fireEvent.click(
    within(dialog).getByRole("button", {
      name: "Adicionar imagem de corpo inteiro",
    }),
  );
  expect(screen.getByLabelText("Background do personagem")).toBeInTheDocument();
});

test("oferece campanhas 3D vinculadas quando a ficha possui imagem de corpo inteiro", async () => {
  localStorage.setItem(
    "espiral:sheet:v1:principal",
    JSON.stringify({
      ...freshSheet(),
      tabletopTokenImage: "https://example.com/body.png",
    }),
  );
  listarCampanhasDaFicha.mockResolvedValue([
    { id: "c1", codigo: "ABCD", nome: "Investigação", tabletop_tipo: "3d" },
    { id: "c2", codigo: "EFGH", nome: "Mesa antiga", tabletop_tipo: "2d" },
  ]);
  render(<FichaEspiral />);
  fireEvent.click(screen.getByRole("button", { name: "Entrar no tabletop" }));
  expect(
    await screen.findByRole("button", { name: "Investigação" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Mesa antiga" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByText(
      "A imagem de corpo inteiro da sua ficha será usada como token.",
    ),
  ).toBeInTheDocument();
  expect(listarCampanhasDaFicha).toHaveBeenCalledWith("espiral:principal");
});
test("ficha integrada ao tabletop usa o personagem solicitado e salva alterações", () => {
  localStorage.setItem(
    "espiral:sheet:v1:ana",
    JSON.stringify({ ...freshSheet(), name: "Ana" }),
  );
  const updated = jest.fn();
  const title = document.title;
  render(<FichaEspiral sheetId="ana" embedded onSheetChange={updated} />);
  expect(screen.getByRole("link", { name: /ESPIRAL Ana/ })).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Entrar no tabletop" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /Ir para tela inicial/ }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Diminuir Integridade" }));
  expect(
    JSON.parse(localStorage.getItem("espiral:sheet:v1:ana")).integrity,
  ).toBe(freshSheet().integrity - 1);
  expect(updated).toHaveBeenLastCalledWith(
    "ana",
    expect.objectContaining({
      name: "Ana",
      integrity: freshSheet().integrity - 1,
    }),
  );
  expect(document.title).toBe(title);
});
test("corpo inteiro permanece acessível ao alternar identidade e Background e salva sem acesso remoto", async () => {
  prepareTokenImage.mockResolvedValue("data:image/webp;base64,dGVzdA==");
  externalizarImagens.mockRejectedValueOnce(
    new Error("Entre na sua conta para enviar arquivos ao R2."),
  );
  render(<FichaEspiral />);
  fireEvent.click(screen.getByRole("button", { name: /Editar identidade/ }));
  fireEvent.click(screen.getByRole("button", { name: /Background/ }));
  fireEvent.click(screen.getByRole("button", { name: /Fechar edição/ }));
  const input = screen.getByLabelText("Enviar imagem de corpo inteiro");
  expect(
    screen.getAllByLabelText("Enviar imagem de corpo inteiro"),
  ).toHaveLength(1);
  const click = jest.spyOn(input, "click");
  fireEvent.click(
    screen.getByRole("button", { name: "Adicionar imagem de corpo inteiro" }),
  );
  expect(click).toHaveBeenCalledTimes(1);
  const file = new File(["body"], "body.png", { type: "image/png" });
  fireEvent.change(input, { target: { files: [file] } });
  await waitFor(() =>
    expect(
      JSON.parse(localStorage.getItem("espiral:sheet:v1:principal"))
        .tabletopTokenImage,
    ).toBe("data:image/webp;base64,dGVzdA=="),
  );
  expect(screen.getByAltText("Corpo inteiro de personagem")).toHaveAttribute(
    "src",
    "data:image/webp;base64,dGVzdA==",
  );
  expect(
    screen.getByText(/Imagem salva neste dispositivo/),
  ).toBeInTheDocument();
  click.mockRestore();
});

test("Protocolo conta êxitos e limita a reserva completa a seis dados", async () => {
  const sheet = freshProtocolSheet();
  sheet.name = "Investigadora";
  sheet.resources.Investigação = 4;
  sheet.pressure = 5;
  localStorage.setItem("espiral:sheet:v1:principal", JSON.stringify(sheet));
  Object.defineProperty(window, "crypto", {
    configurable: true,
    value: {
      getRandomValues: (array) => {
        array[0] = 3;
        return array;
      },
    },
  });
  render(<FichaEspiral />);
  expect(screen.getByText("Investigadora")).toBeInTheDocument();
  expect(
    screen.getByRole("region", { name: "Defesa" }).closest(".es-hero-vitals"),
  ).not.toBeNull();
  expect(screen.queryByRole("heading", { name: "Preparar teste" })).toBeNull();
  expect(screen.queryByRole("img", { name: /Monitor cardíaco/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Rolar Investigação" }));
  const preparation = screen.getByRole("dialog");
  expect(
    within(preparation).getByRole("button", { name: "Usar d12 adicional" }),
  ).toBeInTheDocument();
  fireEvent.click(
    within(preparation).getByRole("button", { name: "3 dados adicionais" }),
  );
  expect(within(preparation).getByText("3/3")).toBeInTheDocument();
  expect(
    within(preparation).queryByRole("button", { name: "4 dados adicionais" }),
  ).toBeNull();
  fireEvent.click(
    within(preparation).getByRole("button", { name: "1 dado adicional" }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: /Rolar Sentido \+ Investigação/ }),
  );
  const dialog = screen.getByRole("dialog", { name: "Sentido + Investigação" });
  await waitFor(
    () => expect(within(dialog).getAllByText("✓ Êxito")).toHaveLength(6),
    { timeout: 2500 },
  );
  expect(within(dialog).getByRole("status")).toHaveTextContent(
    "6 êxito(s). Sucesso",
  );
});

test("arsenal do Protocolo exibe duas armas por página sem apagar as demais", () => {
  const sheet = freshProtocolSheet();
  sheet.weapons = [
    { id: "a", name: "Primeira", damage: "1d6" },
    { id: "b", name: "Segunda", damage: "1d6" },
    { id: "c", name: "Terceira", damage: "1d6" },
  ];
  localStorage.setItem("espiral:sheet:v1:principal", JSON.stringify(sheet));
  render(<FichaEspiral />);
  expect(
    screen.getByRole("button", { name: /Ver arma Primeira/ }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: /Ver arma Segunda/ }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /Ver arma Terceira/ }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Próximas armas" }));
  expect(
    screen.getByRole("button", { name: /Ver arma Terceira/ }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /Ver arma Primeira/ }),
  ).toBeNull();
  expect(screen.getByRole("button", { name: "Próximas armas" })).toBeDisabled();
  expect(
    JSON.parse(localStorage.getItem("espiral:sheet:v1:principal")).weapons,
  ).toHaveLength(3);
});

test("menu mobile seleciona uma seção e recolhe suas opções", () => {
  localStorage.setItem(
    "espiral:sheet:v1:principal",
    JSON.stringify(freshProtocolSheet()),
  );
  const { container } = render(<FichaEspiral />);
  const trigger = screen.getByRole("button", {
    name: /Atributos & estado.*Menu/,
  });
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(trigger);
  const menu = screen.getByRole("navigation", { name: "Navegação mobile" });
  fireEvent.click(
    within(menu).getByRole("button", { name: "Habilidades", exact: true }),
  );
  expect(
    screen.queryByRole("navigation", { name: "Navegação mobile" }),
  ).toBeNull();
  expect(container.querySelector(".protocolo-app")).toHaveAttribute(
    "data-mobile-panel",
    "content",
  );
  expect(
    screen.getByRole("heading", { name: /O que você aprendeu/ }),
  ).toBeInTheDocument();
});

test("Pavor anula todos os dados e produz falha crítica sem somar o dado de medo", async () => {
  localStorage.setItem(
    "espiral:sheet:v1:principal",
    JSON.stringify(freshProtocolSheet()),
  );
  let calls = 0;
  Object.defineProperty(window, "crypto", {
    configurable: true,
    value: {
      getRandomValues: (array) => {
        array[0] = calls++ === 0 ? 0 : 5;
        return array;
      },
    },
  });
  render(<FichaEspiral />);
  fireEvent.click(screen.getByRole("button", { name: "Receber Pavor" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Salvar e ativar Pavor" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Rolar somente Pulso" }));
  const dialog = screen.getByRole("dialog", {
    name: /Pulso.*somente atributo/,
  });
  await waitFor(
    () =>
      expect(within(dialog).getByRole("status")).toHaveTextContent(
        "0 êxito(s). Falha crítica",
      ),
    { timeout: 2500 },
  );
  expect(within(dialog).getByText("Anulado")).toBeInTheDocument();
  expect(
    within(dialog).getByRole("img", { name: "d6: 6" }),
  ).toBeInTheDocument();
});
test("controlar Pavor gasta uma Esperança e tirar 1 encerra o efeito", async () => {
  localStorage.setItem(
    "espiral:sheet:v1:principal",
    JSON.stringify(freshProtocolSheet()),
  );
  Object.defineProperty(window, "crypto", {
    configurable: true,
    value: {
      getRandomValues: (array) => {
        array[0] = 0;
        return array;
      },
    },
  });
  render(<FichaEspiral />);
  fireEvent.click(screen.getByRole("button", { name: "Receber Pavor" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Salvar e ativar Pavor" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Aumentar Pavor" }));
  fireEvent.click(screen.getByRole("button", { name: "Controlar · 1 PE" }));
  let saved = JSON.parse(localStorage.getItem("espiral:sheet:v1:principal"));
  expect(saved.hope).toBe(9);
  expect(saved.pavor).toEqual({
    active: true,
    sides: 6,
    colors: { primary: "#db5b52", glow: "#e14d43" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Rolar somente Pulso" }));
  await waitFor(() =>
    expect(
      JSON.parse(localStorage.getItem("espiral:sheet:v1:principal")).pavor
        .active,
    ).toBe(false),
  );
});

test("relação pendente rola d12 junto a adicionais d6, respeita seis dados e é consumida", async () => {
  const sheet = freshProtocolSheet();
  sheet.resources.Investigação = 4;
  sheet.relationships = [{ id: "ana", name: "Ana", grade: 3, used: true }];
  sheet.relationshipBonus = { relationId: "ana", name: "Ana", sides: 12 };
  localStorage.setItem("espiral:sheet:v1:principal", JSON.stringify(sheet));
  Object.defineProperty(window, "crypto", {
    configurable: true,
    value: {
      getRandomValues: (array) => {
        array[0] = 3;
        return array;
      },
    },
  });
  render(<FichaEspiral />);
  fireEvent.click(screen.getByRole("button", { name: "Rolar Investigação" }));
  const prepare = screen.getByRole("dialog");
  fireEvent.click(
    within(prepare).getByRole("button", { name: "3 dados adicionais" }),
  );
  fireEvent.click(
    within(prepare).getByRole("button", {
      name: /Rolar Sentido \+ Investigação/,
    }),
  );
  const dialog = screen.getByRole("dialog", { name: "Sentido + Investigação" });
  await waitFor(
    () =>
      expect(within(dialog).getByRole("status")).toHaveTextContent(
        "6 êxito(s). Sucesso",
      ),
    { timeout: 2500 },
  );
  expect(
    within(dialog).getByRole("img", { name: "d12: 4" }),
  ).toBeInTheDocument();
  expect(within(dialog).getByText("Relação")).toBeInTheDocument();
  expect(
    JSON.parse(localStorage.getItem("espiral:sheet:v1:principal"))
      .relationshipBonus,
  ).toBeNull();
});

test("corpo inteiro aparece antes do envio remoto e não é bloqueado por armazenamento cheio", async () => {
  localStorage.setItem(
    "espiral:sheet:v1:principal",
    JSON.stringify({ ...freshProtocolSheet(), name: "Alessandra" }),
  );
  prepareTokenImage.mockResolvedValue("data:image/webp;base64,Ym9keQ==");
  let finishUpload;
  externalizarImagens.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishUpload = resolve;
      }),
  );
  render(<FichaEspiral />);
  fireEvent.click(screen.getByRole("button", { name: /Background/ }));
  const store = jest
    .spyOn(Storage.prototype, "setItem")
    .mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
  try {
    fireEvent.change(screen.getByLabelText("Enviar imagem de corpo inteiro"), {
      target: {
        files: [new File(["body"], "body.png", { type: "image/png" })],
      },
    });
    await waitFor(() =>
      expect(
        screen.getByAltText("Corpo inteiro de Alessandra"),
      ).toHaveAttribute("src", "data:image/webp;base64,Ym9keQ=="),
    );
    expect(screen.getByText("Enviando imagem…")).toBeDisabled();
    await act(async () => {
      finishUpload("https://example.com/body.webp");
    });
    expect(screen.getByAltText("Corpo inteiro de Alessandra")).toHaveAttribute(
      "src",
      "https://example.com/body.webp",
    );
    expect(
      screen.getByText(/Armazenamento local cheio; o salvamento/),
    ).toBeInTheDocument();
  } finally {
    store.mockRestore();
  }
});

test("erro ao preparar corpo inteiro aparece no próprio Background", async () => {
  prepareTokenImage.mockRejectedValueOnce(
    new Error("Escolha um arquivo PNG, JPG ou WebP válido."),
  );
  localStorage.setItem(
    "espiral:sheet:v1:principal",
    JSON.stringify(freshProtocolSheet()),
  );
  render(<FichaEspiral />);
  fireEvent.click(screen.getByRole("button", { name: /Background/ }));
  fireEvent.change(screen.getByLabelText("Enviar imagem de corpo inteiro"), {
    target: { files: [new File(["bad"], "bad.png", { type: "image/png" })] },
  });
  expect(
    await screen.findByText("Escolha um arquivo PNG, JPG ou WebP válido."),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Escolher imagem" })).toBeEnabled();
});

test("jogador encontra campanha vinculada pelo código remoto Darkness", async () => {
  window.history.replaceState({}, "", "/?sistema=espiral&ficha=44085861");
  const sheet = {
    ...freshProtocolSheet(),
    name: "Alessandra",
    tabletopTokenImage: "/corpo.png",
  };
  localStorage.setItem("espiral:sheet:v1:44085861", JSON.stringify(sheet));
  buscarPersonagem.mockResolvedValue(sheet);
  listarCampanhasDaFicha.mockImplementation(async (code) =>
    code === "espiral_44085861"
      ? [
          {
            id: "mesa-remota",
            codigo: "MESA",
            nome: "Mesa da Alessandra",
            tabletop_tipo: "3d",
          },
        ]
      : [],
  );
  render(<FichaEspiral />);
  fireEvent.click(screen.getByRole("button", { name: "Entrar no tabletop" }));
  expect(
    await screen.findByRole("button", { name: "Mesa da Alessandra" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByText(/Esta ficha ainda não está vinculada/),
  ).not.toBeInTheDocument();
});

test("embedded defenses appear once above the tabs and remain visible across sections", async () => {
  const sheet = freshProtocolSheet();
  localStorage.setItem(
    "espiral:sheet:v1:embedded-defense",
    JSON.stringify(sheet),
  );
  buscarPersonagem.mockResolvedValueOnce(null);
  const { container } = render(
    <FichaEspiral sheetId="embedded-defense" embedded />,
  );
  const defense = screen.getByRole("region", { name: "Defesa" });
  const tabs = container.querySelector(".es-tabs");
  expect(
    defense.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Corpo & marcas/ }));
  expect(screen.getAllByRole("region", { name: "Defesa" })).toHaveLength(1);
  expect(container.querySelector(".es-sidebar .es-defense-card")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Background/ }));
  expect(screen.getByRole("region", { name: "Defesa" })).toBeVisible();
});

test("ajusta a Integridade unificada e marca Traumas separadamente no mapa", () => {
  const sheet = { ...freshProtocolSheet(), integrity: 20, traumas: {Torso:4}, protections: [{id:'brace',name:'Braçadeira',region:'Braço direito',value:2}] };
  localStorage.setItem('espiral:sheet:v1:principal', JSON.stringify(sheet));
  render(<FichaEspiral/>);
  const quick = within(screen.getByRole('region', {name:'Resumo de Corpo e marcas'}));
  fireEvent.click(quick.getByRole('button', {name:'Abrir mapa corporal'}));
  const dialog = within(screen.getByRole('dialog', {name:'Corpo e marcas'}));
  expect(dialog.queryByLabelText('Dano recebido')).toBeNull();
  const armor = within(dialog.getByRole('group', {name:'Redução de dano em Braço direito: 2'}));
  expect(armor.getAllByRole('button')).toHaveLength(2);
  fireEvent.click(armor.getByRole('button', {name:'Braço direito · Proteção 1'}));
  expect(dialog.getByRole('group', {name:'Redução de dano em Braço direito: 1'})).toBeInTheDocument();
  expect(armor.getByRole('button', {name:'Braço direito · Proteção 1'})).toHaveAttribute('aria-pressed', 'true');
  expect(dialog.getByRole('group', {name:'Braço direito · 0 de 5 Traumas'})).toBeInTheDocument();
  expect(dialog.queryByRole('group', {name:/Redução de dano em Braço esquerdo/})).toBeNull();
  fireEvent.click(dialog.getByRole('button', {name:'+1 Integridade'}));
  const fifth = dialog.getByRole('button', {name:'Torso · Trauma 5'});
  fireEvent.click(fifth);
  const saved = () => JSON.parse(localStorage.getItem('espiral:sheet:v1:principal'));
  expect(saved()).toMatchObject({integrity:21,traumas:{Torso:5}});
  expect(screen.getByRole('button', {name:/Rolar sobrevivência/})).toBeInTheDocument();
  fireEvent.click(fifth);
  expect(saved()).toMatchObject({integrity:21,traumas:{Torso:4}});
  expect(screen.queryByRole('button', {name:/Rolar sobrevivência/})).toBeNull();
  const integrity = dialog.getByLabelText('Integridade atual');
  fireEvent.change(integrity, {target:{value:'15'}});
  fireEvent.blur(integrity);
  expect(saved().integrity).toBe(15);
  fireEvent.click(dialog.getByRole('button', {name:'+10 Integridade'}));
  fireEvent.click(dialog.getByRole('button', {name:'−5 Integridade'}));
  expect(saved().integrity).toBe(20);

});

test("rolagem da ficha incorporada abre o resultado normalmente na ficha", () => {
  localStorage.setItem(
    "espiral:sheet:v1:embedded-roll",
    JSON.stringify(freshProtocolSheet()),
  );
  render(<FichaEspiral sheetId="embedded-roll" embedded />);
  fireEvent.click(screen.getByRole("button", { name: "Rolar somente Pulso" }));
  expect(
    screen.getByRole("dialog", { name: /Pulso.*somente atributo/ }),
  ).toBeInTheDocument();
});

test("reabre o retrato com os ajustes da bandeira e do símbolo de Pressão", () => {
  const sheet = freshProtocolSheet();
  sheet.themePreset = "pride-trans";
  sheet.oppositionPressure = { ...sheet.oppositionPressure, intensity: 10 };
  localStorage.setItem("espiral:sheet:v1:principal", JSON.stringify(sheet));
  const view = render(<FichaEspiral />);
  fireEvent.click(screen.getByRole("button", { name: /Personalização/ }));
  fireEvent.change(screen.getByLabelText("Vertical · Bandeira"), { target: { value: "-10" } });
  fireEvent.change(screen.getByLabelText("Tamanho · Símbolo"), { target: { value: "125" } });
  view.unmount();
  const { container } = render(<FichaEspiral />);
  const art = container.querySelector(".es-hero-art");
  expect(art.querySelector('.pd-pavor-transition[data-active="true"]')).toBeInTheDocument();
  expect(art.style.getPropertyValue("--pd-symbol-scale")).toBe("1.25");
  expect(art.style.getPropertyValue("--pd-backdrop-y")).toBe("-10%");
});

test("temas prontos persistem cores, trocam o símbolo e restauram Darkness", () => {
  localStorage.setItem(
    "espiral:sheet:v1:principal",
    JSON.stringify(freshProtocolSheet()),
  );
  const { container } = render(<FichaEspiral />);
  fireEvent.click(screen.getByRole("button", { name: /Personalização/ }));
  fireEvent.click(screen.getByRole("button", { name: "Aplicar tema Espiral" }));
  expect(container.querySelector(".es-hero-art > .es-spiral")).toHaveAttribute(
    "src",
    "/simbolo-espiral.svg",
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Aplicar tema Absoluto" }),
  );
  expect(container.querySelector(".es-hero-art > .es-spiral")).toHaveAttribute(
    "src",
    "/simbolo-absoluto.png",
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Aplicar tema ATO III · Julgamento" }),
  );
  expect(
    container.querySelector(".pd-portrait-theme-backdrop img"),
  ).toHaveAttribute("src", "/tema-ato-iii-julgamento.png");
  fireEvent.click(screen.getByRole("button", { name: "Orgulho LGBTQI+" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Aplicar tema Não binário" }),
  );
  expect(
    screen.getByRole("img", { name: "Bandeira Não binário" }),
  ).toBeInTheDocument();
  expect(
    JSON.parse(localStorage.getItem("espiral:sheet:v1:principal")).themePreset,
  ).toBe("pride-nonbinary");
  fireEvent.click(
    screen.getByRole("button", { name: "Restaurar tema padrão" }),
  );
  expect(container.querySelector(".es-hero-art > .es-spiral")).toHaveAttribute(
    "src",
    "/simbolo-darkness.png",
  );
  expect(container.querySelector(".pd-portrait-theme-backdrop")).toBeNull();
});

test('Colapso e Desamparo ocupam a própria linha das barras e somem ao recuperar',()=>{
 const sheet={...freshProtocolSheet(),sanity:0,hope:0};
 localStorage.setItem('espiral:sheet:v1:principal',JSON.stringify(sheet));
 const {container}=render(<FichaEspiral/>);
 const collapse=screen.getByText('Colapso',{exact:true});
 const helpless=screen.getByText('Desamparo',{exact:true});
 expect(collapse.parentElement).toHaveClass('hero-dots');
 expect(helpless.parentElement).toHaveClass('hero-dots');
 expect(container.querySelectorAll('.hero-sanity>.pd-reserve-condition,.hero-hope>.pd-reserve-condition')).toHaveLength(0);
 fireEvent.click(screen.getByRole('button',{name:'Esperança 1',exact:true}));
 expect(screen.queryByText('Desamparo',{exact:true})).not.toBeInTheDocument();
 expect(collapse).toBeInTheDocument();
});

test('Estado Mental removido: dados antigos não bloqueiam testes nem aplicam modificadores ou perdas',()=>{
 const sheet={...freshProtocolSheet(),sanity:5,hope:5,psychology:{nextPenalty:2,nextBonus:1,pending:[{id:1,kind:'rupture'}],conditions:[{id:'disconnect'}]},pendingHopeCost:{ability:'Antiga',cost:[4,2]}};
 localStorage.setItem('espiral:sheet:v1:principal',JSON.stringify(sheet));
 Object.defineProperty(window,'crypto',{configurable:true,value:{getRandomValues:array=>{array[0]=0;return array;}}});
 render(<FichaEspiral/>);
 expect(screen.queryByRole('button',{name:/Estado mental/})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Rolar Controle Mental'}));
 fireEvent.click(screen.getByRole('button',{name:/Rolar Sentido \+ Controle Mental/}));
 expect(screen.getByRole('dialog',{name:'Sentido + Controle Mental'})).toBeInTheDocument();
 const saved=JSON.parse(localStorage.getItem('espiral:sheet:v1:principal'));
 expect(saved.sanity).toBe(5);expect(saved.hope).toBe(5);
 expect(saved.psychology).toBeUndefined();expect(saved.pendingHopeCost).toBeUndefined();
});
test('reservas zeradas exibem só as condições e não adicionam Pressão automática',()=>{
 const sheet={...freshProtocolSheet(),sanity:0,hope:0,pressure:0,occupationBenefit:{}};
 localStorage.setItem('espiral:sheet:v1:principal',JSON.stringify(sheet));
 Object.defineProperty(window,'crypto',{configurable:true,value:{getRandomValues:array=>{array[0]=0;return array;}}});
 const {container}=render(<FichaEspiral/>);
 expect(screen.getByText('Colapso',{exact:true})).toBeInTheDocument();expect(screen.getByText('Desamparo',{exact:true})).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Rolar Propósito'}));
 expect(screen.queryByText(/Estado mental ·/)).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:/Rolar Sentido \+ Propósito/}));
 expect(container.querySelectorAll('.pd-roll-die.pressure')).toHaveLength(0);
 expect(screen.queryByRole('dialog',{name:'O que permanece'})).not.toBeInTheDocument();
});

test('efeitos de Pressão ficam na faixa e Abalo reduz automaticamente a próxima rolagem',async()=>{
 const sheet={...freshProtocolSheet(),pressure:1};
 localStorage.setItem('espiral:sheet:v1:principal',JSON.stringify(sheet));
 Object.defineProperty(window,'crypto',{configurable:true,value:{getRandomValues:array=>{array[0]=0;return array;}}});
 render(<FichaEspiral/>);
 fireEvent.click(screen.getByRole('button',{name:'Rolar Investigação'}));fireEvent.click(screen.getByRole('button',{name:/Rolar Sentido \+ Investigação/}));
 expect(within(screen.getByRole('region',{name:'Penalidades e efeitos de Pressão'})).getByText('Abalo')).toBeInTheDocument();
 expect(JSON.parse(localStorage.getItem('espiral:sheet:v1:principal')).sanity).toBe(10);
 const dialog=screen.getByRole('dialog',{name:'Sentido + Investigação'});
 await waitFor(()=>expect(within(dialog).getByRole('button',{name:'Fechar rolagem'})).toBeEnabled(),{timeout:2500});
 fireEvent.click(within(dialog).getByRole('button',{name:'Fechar rolagem'}));
 fireEvent.click(screen.getByRole('button',{name:'Rolar Investigação'}));fireEvent.click(screen.getByRole('button',{name:/Rolar Sentido \+ Investigação/}));
 expect(JSON.parse(localStorage.getItem('espiral:sheet:v1:principal')).pressureEffects.nextPenalty).toBe(0);
 expect(screen.getByRole('dialog',{name:'Sentido + Investigação'}).querySelectorAll('.pd-roll-die')).toHaveLength(2);
 expect(screen.queryByRole('dialog',{name:'O que permanece'})).toBeNull();
});

test('falha de sobrevivência oferece d20 de Lesão puro, sem Pavor, Pressão ou modificadores',async()=>{
 const sheet={...freshProtocolSheet(),integrity:0,pavor:{active:true,sides:6},pressure:1};
 localStorage.setItem('espiral:sheet:v1:principal',JSON.stringify(sheet));
 Object.defineProperty(window,'crypto',{configurable:true,value:{getRandomValues:array=>{array[0]=0;return array;}}});
 render(<FichaEspiral/>);
 fireEvent.click(screen.getByRole('button',{name:'Rolar sobrevivência: Pulso + Propósito'}));
 expect(screen.queryByRole('button',{name:'Rolar Dado de Lesão · d20'})).not.toBeInTheDocument();
 await waitFor(()=>expect(screen.getByRole('button',{name:'Rolar Dado de Lesão · d20'})).toBeInTheDocument(),{timeout:2500});
 const failures=JSON.parse(localStorage.getItem('espiral:sheet:v1:principal')).failures;
 Object.defineProperty(window,'crypto',{configurable:true,value:{getRandomValues:array=>{array[0]=19;return array;}}});
 fireEvent.click(screen.getByRole('button',{name:'Rolar Dado de Lesão · d20'}));
 const dialog=screen.getByRole('dialog',{name:'Dado de Lesão · 1d20'});
 await waitFor(()=>expect(within(dialog).getByRole('img',{name:'d20: 20'})).toBeInTheDocument(),{timeout:2500});
 expect(within(dialog).getByRole('status')).toHaveTextContent('Total: 20');
 expect(dialog.querySelectorAll('.pd-roll-die')).toHaveLength(1);
 expect(dialog.querySelector('.dread')).toBeNull();expect(dialog.querySelector('.pressure')).toBeNull();
 expect(JSON.parse(localStorage.getItem('espiral:sheet:v1:principal')).failures).toBe(failures);
 expect(screen.queryByRole('button',{name:'Rolar Dado de Lesão · d20'})).not.toBeInTheDocument();
});
test('sucesso de sobrevivência não oferece Dado de Lesão',async()=>{
 const sheet={...freshProtocolSheet(),integrity:0};
 localStorage.setItem('espiral:sheet:v1:principal',JSON.stringify(sheet));
 Object.defineProperty(window,'crypto',{configurable:true,value:{getRandomValues:array=>{array[0]=3;return array;}}});
 render(<FichaEspiral/>);fireEvent.click(screen.getByRole('button',{name:'Rolar sobrevivência: Pulso + Propósito'}));
 const dialog=screen.getByRole('dialog',{name:'Pulso + Propósito'});
 await waitFor(()=>expect(within(dialog).getByRole('button',{name:'Fechar rolagem'})).toBeEnabled(),{timeout:2500});
 expect(screen.queryByRole('button',{name:'Rolar Dado de Lesão · d20'})).not.toBeInTheDocument();
});

test('Se esconder rola dois dados de Pulso e restaura os resultados salvos ao reabrir',async()=>{
 const sheet=freshProtocolSheet();sheet.attributes.pulso=4;
 localStorage.setItem('espiral:sheet:v1:principal',JSON.stringify(sheet));
 Object.defineProperty(window,'crypto',{configurable:true,value:{getRandomValues:array=>{array[0]=8;return array;}}});
 const first=render(<FichaEspiral/>);
 fireEvent.click(screen.getByRole('button',{name:'Se esconder',exact:true}));
 const dialog=screen.getByRole('dialog',{name:'Se esconder · Pulso'});
 await waitFor(()=>expect(within(dialog).getByRole('status')).toHaveTextContent('Ocultação salva'),{timeout:2500});
 expect(within(dialog).getAllByRole('img',{name:'d10: 9'})).toHaveLength(2);
 expect(within(dialog).queryByText(/êxito/)).not.toBeInTheDocument();
 const saved=JSON.parse(localStorage.getItem('espiral:sheet:v1:principal')).hidingRoll;
 expect(saved).toMatchObject({dice:[9,9],sides:10,attribute:'pulso',type:'hiding'});
 first.unmount();render(<FichaEspiral/>);
 const stored=screen.getByRole('group',{name:'Ocultação salva'});
 expect(within(stored).getAllByRole('img',{name:'d10: 9'})).toHaveLength(2);
 fireEvent.click(screen.getByRole('button',{name:'Limpar ocultação salva'}));
 expect(screen.queryByRole('group',{name:'Ocultação salva'})).not.toBeInTheDocument();
 expect(JSON.parse(localStorage.getItem('espiral:sheet:v1:principal')).hidingRoll).toBeNull();
});
test('Se esconder inclui circunstâncias e respeita o limite de seis dados',()=>{
 const sheet=freshProtocolSheet();sheet.attributes.pulso=1;
 localStorage.setItem('espiral:sheet:v1:principal',JSON.stringify(sheet));
 Object.defineProperty(window,'crypto',{configurable:true,value:{getRandomValues:array=>{array[0]=2;return array;}}});
 render(<FichaEspiral/>);
 const add=screen.getByRole('button',{name:'Adicionar dado de circunstância de ocultação'});for(let i=0;i<4;i++)fireEvent.click(add);
 fireEvent.click(screen.getByRole('button',{name:'Se esconder',exact:true}));
 expect(JSON.parse(localStorage.getItem('espiral:sheet:v1:principal')).hidingRoll.dice).toEqual([3,3,3,3,3,3]);
 expect(JSON.parse(localStorage.getItem('espiral:sheet:v1:principal')).hidingRoll.sides).toBe(4);
});

test('entra no tabletop 3D na mesma aba sem recarregar o site',async()=>{
 localStorage.setItem('espiral:sheet:v1:principal',JSON.stringify({...freshProtocolSheet(),tabletopTokenImage:'https://example.com/body.png'}));
 listarCampanhasDaFicha.mockResolvedValue([{id:'c1',codigo:'MESA',nome:'Minha mesa',tabletop_tipo:'3d'}]);
 const transition=jest.fn();window.addEventListener('popstate',transition);
 const before=window.location.href;
 try{
  render(<FichaEspiral/>);
  fireEvent.click(screen.getByRole('button',{name:'Entrar no tabletop'}));
  fireEvent.click(await screen.findByRole('button',{name:'Minha mesa'}));
  expect(window.location.search).toContain('tabletop3d=1');
  expect(window.location.search).toContain('papel=jogador');
  expect(transition).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog',{name:'Entrar no tabletop'})).not.toBeInTheDocument();
 }finally{window.removeEventListener('popstate',transition);window.history.replaceState({},'',before);}
});

test('troca de perícia no retrato e fecha a preparação com Escape',()=>{
 localStorage.setItem('espiral:sheet:v1:principal',JSON.stringify(freshProtocolSheet()));
 render(<FichaEspiral/>);
 fireEvent.click(screen.getByRole('button',{name:'Combate'}));
 const prep=screen.getByRole('region',{name:'Combate'});
 expect(prep).toHaveFocus();
 fireEvent.click(screen.getByRole('button',{name:'Selecionar Razão'}));
 expect(screen.getByRole('button',{name:'Selecionar Razão'})).toHaveAttribute('aria-pressed','true');
 expect(prep).toHaveTextContent('Razão');
 expect(prep.querySelector('.pd-roll-attributes')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Investigação'}));
 expect(screen.queryByRole('region',{name:'Combate'})).toBeNull();
 fireEvent.keyDown(screen.getByRole('region',{name:'Investigação'}),{key:'Escape'});
 expect(screen.queryByRole('button',{name:'Rolar meus dados'})).toBeNull();
});

 test('sistema de Oposição prepara e compara os dados no retrato',async()=>{
 localStorage.setItem('espiral:sheet:v1:principal',JSON.stringify(freshProtocolSheet()));
 render(<FichaEspiral/>);
 fireEvent.click(screen.getByRole('button',{name:'Rolar somente Pulso'}));
 const prep=screen.getByRole('region',{name:'Pulso'});
 expect(prep.closest('.es-hero-art')).toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Selecionar Pulso'})).toHaveAttribute('aria-pressed','true');
 expect(screen.queryByRole('dialog')).toBeNull();
 fireEvent.change(screen.getByLabelText('Fonte do Impulso'),{target:{value:'circumstance'}});
 fireEvent.change(screen.getByLabelText('Dado de Impulso'),{target:{value:'8'}});
 jest.spyOn(Math,'random').mockReturnValue(0);
 fireEvent.click(screen.getByRole('button',{name:'Rolar meus dados'}));
 Math.random.mockRestore();
 expect(screen.getByRole('region',{name:'Pulso'}).closest('.es-hero-art')).toBeInTheDocument();
 await waitFor(()=>expect(within(screen.getByRole('region',{name:'Pulso'})).getByRole('status')).toHaveTextContent('Sua soma'),{timeout:3000});
 fireEvent.click(screen.getByText('Comparar oposição'));
 fireEvent.change(screen.getByLabelText('Soma da Oposição + Tensão'),{target:{value:'1'}});
 fireEvent.click(screen.getByText('Comparar resultados'));
 expect(within(screen.getByRole('region',{name:'Pulso'})).getByRole('status')).toHaveTextContent('2 × 1');
 });

test('Domínio posterior consome sua reserva uma vez e recalcula a Oposição',async()=>{
 const sheet={...freshProtocolSheet(),oppositionSkills:{Investigação:{domain:'Maximização',domainMax:2,domainRemaining:2,domainCost:1,impulseMax:2,impulseRemaining:2,impulseSides:8}}};
 localStorage.setItem('espiral:sheet:v1:principal',JSON.stringify(sheet));render(<FichaEspiral/>);
 fireEvent.click(screen.getByRole('button',{name:'Investigação',exact:true}));
 const spy=jest.spyOn(Math,'random').mockReturnValue(0);fireEvent.click(screen.getByRole('button',{name:'Rolar meus dados'}));spy.mockRestore();
 await waitFor(()=>expect(within(screen.getByRole('region',{name:'Investigação'})).getByRole('status')).toHaveTextContent('Sua soma'),{timeout:3000});
 fireEvent.click(screen.getByRole('button',{name:/Usar Maximização/}));
 fireEvent.click(screen.getByText('Comparar oposição'));
 fireEvent.change(screen.getByLabelText('Soma da Oposição + Tensão'),{target:{value:'1'}});
 fireEvent.click(screen.getByText('Comparar resultados'));
 expect(within(screen.getByRole('region',{name:'Investigação'})).getByRole('status')).toHaveTextContent('Sucesso');
 expect(screen.queryByRole('button',{name:/Usar Maximização/})).not.toBeInTheDocument();
 await waitFor(()=>expect(JSON.parse(localStorage.getItem('espiral:sheet:v1:principal')).oppositionSkills.Investigação).toMatchObject({domainRemaining:0,impulseRemaining:2}));
});

test.each([['Esquiva', 2], ['Defesa Natural', 1]])('%s rola Sentido diretamente na ficha', (label, count) => {
  const sheet = freshProtocolSheet();
  sheet.attributes.sentido = 4;
  localStorage.setItem('espiral:sheet:v1:principal', JSON.stringify(sheet));
  render(<FichaEspiral/>);

  fireEvent.click(screen.getByRole('button', { name: 'Rolar ' + label + ' com Sentido' }));

  const result = within(screen.getByRole('region', { name: label }));
  expect(result.getAllByRole('img', { name: 'd10: rolando' })).toHaveLength(count);
  expect(result.queryByRole('button', { name: 'Rolar meus dados' })).not.toBeInTheDocument();
});

test("um clique adiciona a condição com ícone à região escolhida", () => {
  localStorage.setItem('espiral:sheet:v1:principal', JSON.stringify(freshProtocolSheet()));
  render(<FichaEspiral/>);
  fireEvent.click(screen.getByRole('button', {name:/Corpo & marcas/}));
  fireEvent.click(screen.getByRole('button', {name:'Cabeça',exact:true}));
  const picker = within(screen.getByRole('group', {name:'Condição para Cabeça'}));
  const condition = picker.getByRole('button', {name:'Concussão'});
  fireEvent.click(condition);
  expect(condition).toBeDisabled();
  const active = screen.getByRole('list', {name:'Condições ativas'});
  expect(active).toHaveTextContent('Concussão');
  expect(active).toHaveTextContent('Cabeça');
  expect(active.querySelector('svg path').getAttribute('d')).toBe(condition.querySelector('svg path').getAttribute('d'));
  fireEvent.click(within(active).getByRole('button', {name:'Remover Concussão em Cabeça'}));
  expect(condition).toBeEnabled();
});

test("Protocolo alterna o retrato da ficha sem substituir as imagens", () => {
  const sheet = freshProtocolSheet();
  sheet.name = "Aurora";
  sheet.profileImage = "perfil.png";
  sheet.tabletopTokenImage = "corpo.png";
  localStorage.setItem("espiral:sheet:v1:principal", JSON.stringify(sheet));
  render(<FichaEspiral />);
  expect(screen.getByAltText("Retrato de Aurora")).toHaveAttribute("src", "perfil.png");
  fireEvent.click(screen.getByRole("button", {name: /Editar identidade/}));
  const select = screen.getByLabelText("Retrato na ficha");
  fireEvent.change(select, {target: {value: "body"}});
  expect(screen.getByAltText("Retrato de Aurora")).toHaveAttribute("src", "corpo.png");
  fireEvent.change(select, {target: {value: "profile"}});
  expect(screen.getByAltText("Retrato de Aurora")).toHaveAttribute("src", "perfil.png");
});

test("ajusta o enquadramento do retrato de perfil no desktop", () => {
  const matchMedia = window.matchMedia;
  window.matchMedia = query => ({ matches: query === "(min-width: 1101px)" });
  try {
    const sheet = { ...freshProtocolSheet(), profileImage: "perfil.png" };
    localStorage.setItem("espiral:sheet:v1:principal", JSON.stringify(sheet));
    const { container } = render(<FichaEspiral />);
    fireEvent.click(screen.getByRole("button", { name: /Editar identidade/ }));
    fireEvent.change(screen.getByLabelText("Posição horizontal da foto"), { target: { value: "35" } });
    fireEvent.change(screen.getByLabelText(/Zoom da foto/), { target: { value: "130" } });
    const shell = container.querySelector(".es-profile-photo-shell");
    expect(shell.style.getPropertyValue("--portrait-focus")).toBe("65%");
    expect(shell.style.getPropertyValue("--portrait-inset")).toBe("-15%");
  } finally {
    window.matchMedia = matchMedia;
  }
});

test("Protocolo exibe o monitor de Integridade apenas em Corpo & marcas", () => {
  localStorage.setItem("espiral:sheet:v1:principal", JSON.stringify(freshProtocolSheet()));
  render(<FichaEspiral />);
  expect(screen.queryByRole("img", { name: /Monitor cardíaco/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Corpo & marcas/ }));
  expect(screen.getByRole("img", { name: /Monitor cardíaco/ })).toBeVisible();
  expect(screen.getByLabelText("Integridade atual")).toBeEnabled();
});

test("o arsenal recolhido mostra só a seleção e preserva os itens ao reabrir", () => {
  const sheet = freshProtocolSheet();
  sheet.weapons = [{ id: "a", name: "Primeira" }, { id: "b", name: "Segunda" }];
  sheet.protections = [{ id: "c", name: "Colete" }];
  localStorage.setItem("espiral:sheet:v1:principal", JSON.stringify(sheet));
  render(<FichaEspiral />);
  const kit = within(screen.getByLabelText("Arsenal do personagem"));
  const toggle = kit.getByRole("button", { name: "Arsenal" });
  fireEvent.click(kit.getByRole("button", { name: /Ver arma Primeira/ }));
  fireEvent.click(kit.getByRole("button", { name: /Ver proteção Colete/ }));
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(kit.getByText("Primeira")).toBeVisible();
  expect(kit.getByText("Colete")).toBeVisible();
  expect(kit.queryByText("Segunda")).toBeNull();
  fireEvent.click(toggle);
  expect(kit.getByRole("button", { name: /Ver arma Primeira/ })).toHaveAttribute("aria-pressed", "true");
  expect(kit.getByRole("button", { name: /Ver arma Segunda/ })).toBeVisible();
});

test("dossiê usa o limite atual de Sanidade e abre a edição pelo cabeçalho", () => {
  const sheet = { ...freshProtocolSheet(), sanity: 6, sanityMax: 8, hope: 7 };
  localStorage.setItem("espiral:sheet:v1:principal", JSON.stringify(sheet));
  const { container } = render(<FichaEspiral />);
  expect(screen.getByText("6/8")).toBeVisible();
  expect(screen.getByText("7/10")).toBeVisible();
  expect(container.querySelector(".es-hero-art button")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Editar identidade" }));
  expect(screen.getByRole("button", { name: "Adicionar foto de perfil" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Preparar oposição" }).closest(".es-section-title")).toHaveTextContent("Perícias");
});

test("aguarda a ficha Darkness sem gravar nem adaptar uma ficha provisória", async () => {
  const id = "darkness-reaberta";
  const key = "espiral:sheet:v1:" + id;
  localStorage.setItem("espiral:pending:" + id, "1");
  let finish;
  buscarPersonagem.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  const updated = jest.fn();
  render(<FichaEspiral sheetId={id} onSheetChange={updated} />);
  expect(screen.getByText("Carregando ficha…")).toBeVisible();
  expect(screen.queryByText("Adaptar ficha para Darkness")).toBeNull();
  expect(localStorage.getItem(key)).toBeNull();
  expect(updated).not.toHaveBeenCalled();
  const remote = {
    ...freshProtocolSheet(), name: "Investigadora",
    resources: { Medicina: 3, Investigação: 2 },
    oppositionSkills: { Medicina: { domainMax: 3, domainRemaining: 1, impulseMax: 3, impulseRemaining: 0 } },
    inventory: "Caderno", inventoryItems: [{ id: "item", name: "Lanterna", quantity: 2 }],
    weapons: [{ id: "a", name: "Primeira" }], protections: [{ id: "p", name: "Colete" }],
  };
  await act(async () => { finish(remote); });
  expect(screen.getByRole("group", { name: "Domínio de Medicina: 1/3" })).toBeVisible();
  expect(screen.getByRole("group", { name: "Domínio de Investigação: 2/2" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /Inventário/ }));
  const inventory = within(screen.getByLabelText("Itens do inventário"));
  for (const name of ["Caderno", "Lanterna", "Primeira", "Colete"]) {
    expect(inventory.getByText(name)).toBeVisible();
  }
  expect(JSON.parse(localStorage.getItem(key)).oppositionSkills.Medicina.impulseRemaining).toBe(0);
  expect(localStorage.getItem("espiral:pending:" + id)).toBeNull();
});

test("uma falha ao carregar o Darkness permite tentar novamente sem criar uma cópia vazia", async () => {
  buscarPersonagem.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({
    ...freshProtocolSheet(), name: "Ficha recuperada", inventory: "Caderno",
  });
  render(<FichaEspiral sheetId="darkness-retry" />);
  const retry = await screen.findByRole("button", { name: "Tentar novamente" });
  expect(localStorage.getItem("espiral:sheet:v1:darkness-retry")).toBeNull();
  fireEvent.click(retry);
  expect(await screen.findByText("Ficha recuperada")).toBeVisible();
  expect(JSON.parse(localStorage.getItem("espiral:sheet:v1:darkness-retry")).inventory).toBe("Caderno");
});

test('Darkness Tabletop abre campanha 2D vinculada com o ID remoto do jogador', async () => {
  localStorage.setItem('espiral:sheet:v1:principal', JSON.stringify({ ...freshProtocolSheet(), tabletopTokenImage: '/body.png' }));
  listarCampanhasDaFicha.mockImplementation(async id => id === 'espiral_principal'
    ? [{ id: 'c2', codigo: 'PLANO2', nome: 'Arquivo 2D', tabletop_tipo: '2d' }] : []);
  const before = window.location.href;
  try {
    render(<FichaEspiral />);
    fireEvent.click(screen.getByRole('button', { name: 'Entrar no tabletop' }));
    fireEvent.click(await screen.findByLabelText('Darkness Tabletop'));
    fireEvent.click(await screen.findByRole('button', { name: 'Arquivo 2D' }));
    const params = new URLSearchParams(window.location.search);
    expect(params.get('tabletop')).toBe('darkness');
    expect(params.has('tabletop3d')).toBe(false);
    expect(params.get('vinculo')).toBe('espiral_principal');
    expect(params.get('papel')).toBe('jogador');
  } finally { window.history.replaceState({}, '', before); }
});
