/* =========================================================
   MEUS ARQUIVOS — PROGRAMA DE FORMAÇÃO HI
   Salva os arquivos da formação numa pasta do próprio PC
   (Documentos\Formação HI\NN - Etapa), sem abrir o Explorer.

   - Usa a File System Access API (Google Chrome / Microsoft Edge).
   - Na primeira vez o colaborador escolhe a pasta Documentos;
     o site cria "Formação HI" e uma subpasta para cada etapa.
   - A referência da pasta fica no IndexedDB deste navegador.
     Os arquivos NUNCA saem do PC (nada vai para a internet).
   - Etapas: quadro montado antes da .etapa-nav
     (número lido de .btn-concluir[data-etapa]).
   - Home: bloco montado logo após #progressoFormacao.
   - Com login (Assets/conta.js), registra no Supabase SÓ a lista
     da pasta (nome, tipo, tamanho, data) para o painel ADM.
     Tabela arquivos_formacao (supabase/configuracao.sql).
========================================================= */

(function () {

    var RAIZ = "Formação HI";

    var ETAPAS = [
        "Fundamentos",
        "HIstudio",
        "Portal de Telemetria",
        "SPDSW",
        "PostgreSQL",
        "HIscada Pro",
        "Atendimento ao Cliente",
        "MQTT",
        "GTON C SET e ESC717",
        "GTON M",
        "GTON P",
        "IHM Touch Screen",
        "IHM Alfanumérica",
        "Rádios",
        "Conclusão"
    ];

    var SUPORTADO = typeof window.showDirectoryPicker === "function" &&
        typeof window.indexedDB !== "undefined";

    function nomePasta(n) {
        return (n < 10 ? "0" : "") + n + " - " + ETAPAS[n - 1];
    }

    /* ---------- IndexedDB (guarda só a referência da pasta) ---------- */

    function abrirBanco() {
        return new Promise(function (ok, erro) {
            var req = indexedDB.open("formacaoHI.arquivos", 1);
            req.onupgradeneeded = function () {
                req.result.createObjectStore("config");
            };
            req.onsuccess = function () { ok(req.result); };
            req.onerror = function () { erro(req.error); };
        });
    }

    function lerConfig(chave) {
        return abrirBanco().then(function (db) {
            return new Promise(function (ok, erro) {
                var req = db.transaction("config").objectStore("config").get(chave);
                req.onsuccess = function () { ok(req.result); };
                req.onerror = function () { erro(req.error); };
            });
        });
    }

    function gravarConfig(chave, valor) {
        return abrirBanco().then(function (db) {
            return new Promise(function (ok, erro) {
                var tx = db.transaction("config", "readwrite");
                tx.objectStore("config").put(valor, chave);
                tx.oncomplete = function () { ok(); };
                tx.onerror = function () { erro(tx.error); };
            });
        });
    }

    /* ---------- Pasta e permissão ---------- */

    async function permissao(pasta, pedir) {
        if (!pasta.queryPermission) return true;
        var opcoes = { mode: "readwrite" };
        if (await pasta.queryPermission(opcoes) === "granted") return true;
        if (!pedir) return false;
        return await pasta.requestPermission(opcoes) === "granted";
    }

    /* "sem-suporte" | "sem-pasta" | "sem-permissao" | "pronto" */
    async function estadoAtual() {
        if (!SUPORTADO) return { estado: "sem-suporte" };
        var raiz = null;
        try { raiz = await lerConfig("raiz"); } catch (e) { raiz = null; }
        if (!raiz) return { estado: "sem-pasta" };
        var base = "";
        try { base = (await lerConfig("base")) || ""; } catch (e) { base = ""; }
        var ok = false;
        try { ok = await permissao(raiz, false); } catch (e) { ok = false; }
        return { estado: ok ? "pronto" : "sem-permissao", raiz: raiz, base: base };
    }

    async function criarEstrutura(raiz) {
        for (var n = 1; n <= ETAPAS.length; n++) {
            await raiz.getDirectoryHandle(nomePasta(n), { create: true });
        }
    }

    async function configurar() {
        var escolhida;
        try {
            escolhida = await window.showDirectoryPicker({
                id: "formacao-hi",
                mode: "readwrite",
                startIn: "documents"
            });
        } catch (e) {
            if (e && e.name === "AbortError") return false;
            throw e;
        }
        var raiz = escolhida.name === RAIZ
            ? escolhida
            : await escolhida.getDirectoryHandle(RAIZ, { create: true });
        await criarEstrutura(raiz);
        await gravarConfig("raiz", raiz);
        await gravarConfig("base", escolhida.name === RAIZ ? "" : escolhida.name);
        registrarTudo(raiz);
        return true;
    }

    async function liberar(raiz) {
        var ok = await permissao(raiz, true);
        if (ok) await criarEstrutura(raiz);
        return ok;
    }

    /* ---------- Registro no painel ADM (só nomes, tamanhos e datas) ---------- */

    var MAX_ITENS = 300;
    var pendentes = {};
    var enviando = false;

    function conta() {
        var c = window.FormacaoHIConta;
        return c && typeof c.rest === "function" ? c : null;
    }

    function registrar(etapa, itens) {
        pendentes[etapa] = (itens || []).slice(0, MAX_ITENS);
        enviarPendentes();
    }

    function enviarPendentes() {
        var c = conta();
        var usuario = c && c.usuario();
        if (!usuario || enviando) return;
        var etapas = Object.keys(pendentes);
        if (!etapas.length) return;

        var agora = new Date().toISOString();
        var linhas = etapas.map(function (e) {
            return { user_id: usuario.id, etapa: Number(e), arquivos: pendentes[e], atualizado_em: agora };
        });
        pendentes = {};
        enviando = true;

        c.rest("arquivos_formacao?on_conflict=user_id,etapa", {
            method: "POST",
            headers: { "Prefer": "resolution=merge-duplicates,return=minimal" },
            body: linhas
        }).then(function () {
            enviando = false;
            enviarPendentes();
        }, function () {
            /* sem rede ou tabela ainda não criada: tenta no próximo acesso */
            enviando = false;
        });
    }

    async function descrever(pasta) {
        var itens = [];
        for await (var par of pasta.entries()) {
            var h = par[1];
            var item = { n: String(h.name).slice(0, 200), t: h.kind === "directory" ? "d" : "f" };
            try {
                if (h.kind === "directory") {
                    var q = 0;
                    for await (var sub of h.keys()) { q++; if (q > 999) break; }
                    item.q = q;
                } else {
                    var f = await h.getFile();
                    item.s = f.size;
                    item.m = new Date(f.lastModified).toISOString();
                }
            } catch (e) { /* item sem acesso: registra só o nome */ }
            itens.push(item);
            if (itens.length >= MAX_ITENS) break;
        }
        return itens;
    }

    /* home: registra a pasta (etapa 0) e as 15 subpastas de uma vez */
    async function registrarTudo(raiz) {
        if (!conta()) return;
        registrar(0, []);
        for (var n = 1; n <= ETAPAS.length; n++) {
            try {
                var pasta = await raiz.getDirectoryHandle(nomePasta(n), { create: true });
                pendentes[n] = await descrever(pasta);
            } catch (e) { /* ignora a subpasta com problema */ }
        }
        enviarPendentes();
    }

    /* ---------- Utilidades de exibição ---------- */

    function nomeBase(base) {
        if (!base) return "";
        return /^documents$/i.test(base) ? "Documentos" : base;
    }

    function caminho(base, n) {
        var partes = [];
        if (nomeBase(base)) partes.push(nomeBase(base));
        partes.push(RAIZ);
        if (n) partes.push(nomePasta(n));
        return partes.join(" › ");
    }

    function tamanho(bytes) {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1048576) return (bytes / 1024).toFixed(1).replace(".", ",") + " KB";
        return (bytes / 1048576).toFixed(1).replace(".", ",") + " MB";
    }

    function data(ms) {
        try {
            return new Date(ms).toLocaleString("pt-BR", {
                day: "2-digit", month: "2-digit", year: "numeric",
                hour: "2-digit", minute: "2-digit"
            });
        } catch (e) {
            return "";
        }
    }

    function el(tag, classe, texto) {
        var e = document.createElement(tag);
        if (classe) e.className = classe;
        if (texto != null) e.textContent = texto;
        return e;
    }

    function botao(texto, classe, acao) {
        var b = el("button", "ma-btn " + (classe || ""), texto);
        b.type = "button";
        b.addEventListener("click", acao);
        return b;
    }

    function aviso(caixa, texto, erro) {
        var p = caixa.querySelector(".ma-aviso");
        if (!p) {
            p = el("p", "ma-aviso");
            p.setAttribute("role", "status");
            caixa.appendChild(p);
        }
        p.textContent = texto;
        p.classList.toggle("ma-aviso--erro", !!erro);
        clearTimeout(p._t);
        p._t = setTimeout(function () { p.textContent = ""; }, 6000);
    }

    var VISUALIZA = /\.(pdf|png|jpe?g|gif|webp|svg|txt|csv|json|xml|html?|lua|st|md)$/i;

    /* ---------- Quadro da etapa ---------- */

    function montarEtapa(n, ancora) {
        var caixa = el("section", "meus-arquivos");
        caixa.setAttribute("aria-label", "Meus arquivos desta etapa");
        ancora.parentNode.insertBefore(caixa, ancora);

        async function render() {
            var info = await estadoAtual();
            caixa.innerHTML = "";

            var topo = el("div", "ma-topo");
            var titulos = el("div", "ma-titulos");
            titulos.appendChild(el("h3", "ma-titulo", "Meus arquivos desta etapa"));
            titulos.appendChild(el("p", "ma-caminho", caminho(info.base, n)));
            topo.appendChild(titulos);
            caixa.appendChild(topo);

            if (info.estado === "sem-suporte") {
                caixa.appendChild(el("p", "ma-texto",
                    "Este recurso funciona no Google Chrome ou no Microsoft Edge. " +
                    "Abra o site em um deles para salvar seus arquivos na pasta de formação."));
                return;
            }

            if (info.estado === "sem-pasta") {
                caixa.appendChild(el("p", "ma-texto",
                    "Crie sua pasta de formação uma única vez. Na janela que abrir, " +
                    "escolha a pasta Documentos e clique em “Selecionar pasta”: o site cria " +
                    "a pasta “" + RAIZ + "” com uma subpasta para cada etapa."));
                topo.appendChild(botao("Criar minha pasta de formação", "ma-btn--principal", async function () {
                    try {
                        if (await configurar()) render();
                    } catch (e) {
                        aviso(caixa, "Não foi possível usar essa pasta. Tente escolher a pasta Documentos.", true);
                    }
                }));
                return;
            }

            if (info.estado === "sem-permissao") {
                caixa.appendChild(el("p", "ma-texto",
                    "O navegador precisa da sua permissão para acessar a pasta “" + RAIZ + "”. " +
                    "Na mensagem que aparecer, escolha permitir (de preferência “em todas as visitas”)."));
                topo.appendChild(botao("Permitir acesso à pasta", "ma-btn--principal", async function () {
                    try {
                        if (await liberar(info.raiz)) render();
                    } catch (e) {
                        aviso(caixa, "A pasta não foi encontrada. Crie a pasta de formação novamente.", true);
                        await gravarConfig("raiz", null);
                        render();
                    }
                }));
                return;
            }

            /* pronto */
            var pasta;
            try {
                pasta = await info.raiz.getDirectoryHandle(nomePasta(n), { create: true });
            } catch (e) {
                await gravarConfig("raiz", null);
                aviso(caixa, "A pasta “" + RAIZ + "” não foi encontrada. Crie-a novamente.", true);
                setTimeout(render, 1500);
                return;
            }

            var entrada = el("input");
            entrada.type = "file";
            entrada.multiple = true;
            entrada.hidden = true;
            entrada.addEventListener("change", function () {
                salvar(entrada.files);
                entrada.value = "";
            });

            var acoes = el("div", "ma-acoes");
            acoes.appendChild(botao("Adicionar arquivos", "ma-btn--principal", function () { entrada.click(); }));
            acoes.appendChild(botao("Atualizar", "", function () { listar(); }));
            topo.appendChild(acoes);
            caixa.appendChild(entrada);

            var zona = el("div", "ma-zona", "Arraste arquivos aqui para salvar nesta etapa");
            ["dragenter", "dragover"].forEach(function (ev) {
                zona.addEventListener(ev, function (e) {
                    e.preventDefault();
                    zona.classList.add("ma-zona--ativa");
                });
            });
            ["dragleave", "drop"].forEach(function (ev) {
                zona.addEventListener(ev, function () { zona.classList.remove("ma-zona--ativa"); });
            });
            zona.addEventListener("drop", function (e) {
                e.preventDefault();
                if (e.dataTransfer && e.dataTransfer.files.length) salvar(e.dataTransfer.files);
            });
            caixa.appendChild(zona);

            var lista = el("ul", "ma-lista");
            caixa.appendChild(lista);

            var rodape = el("p", "ma-dica");
            rodape.appendChild(document.createTextNode(
                "Ao salvar no HIstudio, HIscada Pro, SPDSW e outros programas, escolha a pasta: "));
            rodape.appendChild(el("strong", "", caminho(info.base, n)));
            rodape.appendChild(document.createTextNode(". "));
            var trocar = el("a", "ma-link", "Trocar pasta");
            trocar.href = "#";
            trocar.addEventListener("click", async function (e) {
                e.preventDefault();
                try {
                    if (await configurar()) render();
                } catch (err) {
                    aviso(caixa, "Não foi possível usar essa pasta.", true);
                }
            });
            rodape.appendChild(trocar);
            caixa.appendChild(rodape);

            async function salvar(arquivos) {
                var salvos = 0;
                for (var i = 0; i < arquivos.length; i++) {
                    var arq = arquivos[i];
                    var existe = false;
                    try {
                        await pasta.getFileHandle(arq.name);
                        existe = true;
                    } catch (e) { existe = false; }
                    if (existe && !confirm("Já existe “" + arq.name + "” nesta pasta. Substituir?")) continue;
                    try {
                        var h = await pasta.getFileHandle(arq.name, { create: true });
                        var w = await h.createWritable();
                        await w.write(arq);
                        await w.close();
                        salvos++;
                    } catch (e) {
                        aviso(caixa, "Não foi possível salvar “" + arq.name + "”.", true);
                    }
                }
                if (salvos) aviso(caixa, salvos === 1 ? "1 arquivo salvo." : salvos + " arquivos salvos.");
                listar();
            }

            async function listar() {
                var itens = [];
                try {
                    for await (var par of pasta.entries()) {
                        itens.push(par[1]);
                    }
                } catch (e) {
                    render();
                    return;
                }
                itens.sort(function (a, b) {
                    if (a.kind !== b.kind) return a.kind === "directory" ? -1 : 1;
                    return a.name.localeCompare(b.name, "pt-BR", { numeric: true });
                });

                descrever(pasta).then(function (r) { registrar(n, r); }, function () {});

                lista.innerHTML = "";
                if (!itens.length) {
                    lista.appendChild(el("li", "ma-vazio", "Nenhum arquivo nesta pasta ainda."));
                    return;
                }

                for (var i = 0; i < itens.length; i++) {
                    var item = itens[i];
                    var li = el("li", "ma-item");
                    var icone = el("span", "ma-item__icone ma-item__icone--" + (item.kind === "directory" ? "pasta" : "arquivo"));
                    icone.setAttribute("aria-hidden", "true");
                    li.appendChild(icone);

                    var info2 = el("div", "ma-item__info");
                    info2.appendChild(el("span", "ma-item__nome", item.name));
                    var meta = el("span", "ma-item__meta");
                    info2.appendChild(meta);
                    li.appendChild(info2);

                    if (item.kind === "directory") {
                        meta.textContent = "Pasta";
                    } else {
                        try {
                            var f = await item.getFile();
                            meta.textContent = tamanho(f.size) + " · " + data(f.lastModified);
                        } catch (e) {
                            meta.textContent = "";
                        }
                        var acoesItem = el("div", "ma-item__acoes");
                        acoesItem.appendChild(botao("Abrir", "ma-btn--mini", abrir.bind(null, item)));
                        acoesItem.appendChild(botao("Excluir", "ma-btn--mini ma-btn--perigo", excluir.bind(null, item)));
                        li.appendChild(acoesItem);
                    }
                    lista.appendChild(li);
                }
            }

            async function abrir(item) {
                try {
                    var f = await item.getFile();
                    var url = URL.createObjectURL(f);
                    if (VISUALIZA.test(item.name)) {
                        window.open(url, "_blank", "noopener");
                    } else {
                        var a = document.createElement("a");
                        a.href = url;
                        a.download = item.name;
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                    }
                    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
                } catch (e) {
                    aviso(caixa, "Não foi possível abrir “" + item.name + "”.", true);
                }
            }

            async function excluir(item) {
                if (!confirm("Excluir “" + item.name + "” da pasta desta etapa? Essa ação não pode ser desfeita.")) return;
                try {
                    await pasta.removeEntry(item.name);
                    aviso(caixa, "Arquivo excluído.");
                } catch (e) {
                    aviso(caixa, "Não foi possível excluir “" + item.name + "”.", true);
                }
                listar();
            }

            listar();
        }

        render();
    }

    /* ---------- Bloco da home ---------- */

    function montarHome(ancora) {
        var caixa = el("section", "meus-arquivos meus-arquivos--home");
        caixa.setAttribute("aria-label", "Minha pasta de formação");
        ancora.parentNode.insertBefore(caixa, ancora.nextSibling);

        async function render() {
            var info = await estadoAtual();
            caixa.innerHTML = "";

            var topo = el("div", "ma-topo");
            var titulos = el("div", "ma-titulos");
            titulos.appendChild(el("h3", "ma-titulo", "Minha pasta de formação"));
            topo.appendChild(titulos);
            caixa.appendChild(topo);

            if (info.estado === "sem-suporte") {
                titulos.appendChild(el("p", "ma-texto",
                    "Para salvar seus arquivos da formação direto pelo site, use o Google Chrome ou o Microsoft Edge."));
                return;
            }

            if (info.estado === "sem-pasta") {
                titulos.appendChild(el("p", "ma-texto",
                    "Crie uma vez a pasta “" + RAIZ + "” em Documentos, com uma subpasta para cada etapa. " +
                    "Depois, cada etapa mostra e salva os seus arquivos sem você precisar abrir o Explorer."));
                topo.appendChild(botao("Criar minha pasta de formação", "ma-btn--principal", async function () {
                    try {
                        if (await configurar()) render();
                    } catch (e) {
                        aviso(caixa, "Não foi possível usar essa pasta. Tente escolher a pasta Documentos.", true);
                    }
                }));
                return;
            }

            if (info.estado === "sem-permissao") {
                titulos.appendChild(el("p", "ma-caminho", caminho(info.base)));
                titulos.appendChild(el("p", "ma-texto", "Permita o acesso para o site listar e salvar seus arquivos."));
                topo.appendChild(botao("Permitir acesso à pasta", "ma-btn--principal", async function () {
                    try {
                        if (await liberar(info.raiz)) render();
                    } catch (e) {
                        await gravarConfig("raiz", null);
                        render();
                    }
                }));
                return;
            }

            registrarTudo(info.raiz);
            titulos.appendChild(el("p", "ma-caminho", caminho(info.base)));
            titulos.appendChild(el("p", "ma-texto",
                "Pasta pronta, com uma subpasta para cada uma das " + ETAPAS.length +
                " etapas. Os arquivos ficam no seu PC; o quadro “Meus arquivos” de cada etapa mostra os arquivos dela."));
            topo.appendChild(botao("Trocar pasta", "", async function () {
                try {
                    if (await configurar()) render();
                } catch (e) {
                    aviso(caixa, "Não foi possível usar essa pasta.", true);
                }
            }));
        }

        render();
    }

    /* ---------- Início ---------- */

    function iniciar() {
        var c = conta();
        if (c && typeof c.aoEntrar === "function") c.aoEntrar(enviarPendentes);

        var concluir = document.querySelector(".btn-concluir[data-etapa]");
        var nav = document.querySelector(".etapa-nav");
        var n = concluir ? parseInt(concluir.getAttribute("data-etapa"), 10) : 0;

        if (n >= 1 && n <= ETAPAS.length && nav) {
            montarEtapa(n, nav);
            return;
        }

        var progresso = document.getElementById("progressoFormacao");
        if (progresso) montarHome(progresso);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", iniciar);
    } else {
        iniciar();
    }

    window.FormacaoHIArquivos = { nomePasta: nomePasta, RAIZ: RAIZ };

})();
