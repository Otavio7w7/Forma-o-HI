/* =========================================================
   LOGIN DO COLABORADOR — PROGRAMA DE FORMAÇÃO HI
   Usa o Supabase (Auth + tabela "progresso") pela API REST,
   sem biblioteca extra. Configuração em Assets/config-conta.js.
   - Sem configuração: não faz nada (site como antes).
   - Com configuração: pede login (e-mail e senha) para usar
     o portal e grava na conta as etapas concluídas, a última
     etapa aberta e a data do último acesso.
   - Progresso que já estava no navegador (antes do login)
     é somado à conta no primeiro login: ninguém perde nada.
   - window.FormacaoHIConta: usado pelo Assets/admin.html.
========================================================= */

(function () {

    var cfg = window.FORMACAO_HI_SUPABASE || {};
    var URL_BASE = String(cfg.url || "").replace(/\/+$/, "");
    var CHAVE_API = String(cfg.anonKey || "");

    if (!URL_BASE || !CHAVE_API) {
        return;
    }

    /* versão do site (conta.js?v=...), repassada aos links que o script cria */
    var VERSAO = (function () {
        var s = document.currentScript;
        var m = s && /[?&]v=([^&#]+)/.exec(s.src);
        return m ? m[1] : "";
    })();

    function comVersao(url) {
        return VERSAO ? url + (url.indexOf("?") === -1 ? "?" : "&") + "v=" + VERSAO : url;
    }

    var CH_SESSAO = "formacaoHI.sessao";
    var CH_DONO = "formacaoHI.dono";
    var CH_PENDENTE = "formacaoHI.pendente";

    var paginaAdmin = window.FORMACAO_HI_PAGINA_ADMIN === true;
    var progresso = window.FormacaoHIProgresso || null;
    var botaoEtapa = document.querySelector(".btn-concluir[data-etapa]");
    var etapaDaPagina = botaoEtapa ? Number(botaoEtapa.getAttribute("data-etapa")) : null;

    var sessao = null;
    var logado = false;
    var renovando = null;
    var aoEntrar = [];


    /* -----------------------------------------------------
       ARMAZENAMENTO LOCAL
    ----------------------------------------------------- */

    function lerLocal(chave) {
        try {
            return localStorage.getItem(chave);
        } catch (e) {
            return null;
        }
    }

    function gravarLocal(chave, valor) {
        try {
            if (valor === null) {
                localStorage.removeItem(chave);
            } else {
                localStorage.setItem(chave, valor);
            }
        } catch (e) {
            /* sem localStorage: vale só nesta página */
        }
    }

    function carregarSessao() {
        try {
            var s = JSON.parse(lerLocal(CH_SESSAO) || "null");
            return s && s.access_token && s.refresh_token && s.user ? s : null;
        } catch (e) {
            return null;
        }
    }

    function guardarSessao(resp) {
        var u = resp.user || {};
        var meta = u.user_metadata || {};
        sessao = {
            access_token: resp.access_token,
            refresh_token: resp.refresh_token,
            expires_at: resp.expires_at || (Math.floor(Date.now() / 1000) + (resp.expires_in || 3600)),
            user: {
                id: u.id,
                email: u.email || "",
                nome: meta.nome || (sessao && sessao.user.nome) || ""
            }
        };
        gravarLocal(CH_SESSAO, JSON.stringify(sessao));
    }

    function apagarSessao() {
        sessao = null;
        gravarLocal(CH_SESSAO, null);
    }


    /* -----------------------------------------------------
       API DO SUPABASE
    ----------------------------------------------------- */

    function chamar(caminho, opcoes, token) {
        opcoes = opcoes || {};
        var cabecalhos = {
            "apikey": CHAVE_API,
            "Content-Type": "application/json"
        };
        if (token) {
            cabecalhos["Authorization"] = "Bearer " + token;
        }
        Object.keys(opcoes.headers || {}).forEach(function (k) {
            cabecalhos[k] = opcoes.headers[k];
        });

        return fetch(URL_BASE + caminho, {
            method: opcoes.method || "GET",
            headers: cabecalhos,
            body: opcoes.body ? JSON.stringify(opcoes.body) : undefined
        }).then(function (r) {
            return r.text().then(function (txt) {
                var dados = null;
                try { dados = txt ? JSON.parse(txt) : null; } catch (e) { dados = txt; }
                if (!r.ok) {
                    var erro = new Error(
                        (dados && (dados.msg || dados.error_description || dados.message || dados.error)) ||
                        ("Erro " + r.status)
                    );
                    erro.status = r.status;
                    erro.codigo = dados && (dados.error_code || dados.code);
                    throw erro;
                }
                return dados;
            });
        });
    }

    function renovar() {
        if (!renovando) {
            renovando = chamar("/auth/v1/token?grant_type=refresh_token", {
                method: "POST",
                body: { refresh_token: sessao.refresh_token }
            }).then(function (resp) {
                guardarSessao(resp);
                renovando = null;
                return sessao.access_token;
            }, function (erro) {
                renovando = null;
                if (erro.status === 400 || erro.status === 401 || erro.status === 403) {
                    apagarSessao();
                    logado = false;
                    mostrarLogin("Sua sessão expirou. Entre novamente.");
                }
                throw erro;
            });
        }
        return renovando;
    }

    function token() {
        if (!sessao) {
            return Promise.reject(new Error("Sem sessão"));
        }
        if (sessao.expires_at - 60 > Date.now() / 1000) {
            return Promise.resolve(sessao.access_token);
        }
        return renovar();
    }

    /* chamada autenticada à API REST (tabelas) */
    function rest(caminho, opcoes) {
        return token().then(function (t) {
            return chamar("/rest/v1/" + caminho, opcoes, t);
        });
    }

    function traduzirErro(erro) {
        var m = String((erro && erro.message) || "");
        if (/invalid login credentials/i.test(m)) return "Usuário/e-mail ou senha incorretos.";
        if (/database error saving new user|usuario_em_uso/i.test(m)) return "Este usuário já está em uso. Escolha outro.";
        if (/already registered|already been registered|user_already_exists/i.test(m + (erro.codigo || ""))) {
            return "Este e-mail já tem conta. Use a aba Entrar.";
        }
        if (/password should be at least/i.test(m)) return "A senha precisa ter pelo menos 6 caracteres.";
        if (/email not confirmed/i.test(m)) return "E-mail ainda não confirmado. Fale com o administrador.";
        if (/unable to validate email|invalid format|email address .* is invalid/i.test(m)) return "E-mail inválido.";
        if (/signups not allowed/i.test(m)) return "Criação de contas desativada. Fale com o administrador.";
        if (/rate limit|too many|over_email_send_rate_limit/i.test(m + (erro.codigo || ""))) return "Muitas tentativas. Aguarde alguns minutos.";
        if (/for security purposes|only request this after/i.test(m)) return "Aguarde um minuto antes de pedir outro link.";
        if (/should be different|same_password/i.test(m + (erro.codigo || ""))) return "A nova senha precisa ser diferente da anterior.";
        if (/weak|pwned|weak_password/i.test(m + (erro.codigo || ""))) return "Senha fraca. Use uma senha mais forte.";
        if (/failed to fetch|networkerror|load failed/i.test(m)) return "Sem conexão com o servidor. Verifique a internet.";
        return "Não foi possível concluir: " + m;
    }


    /* -----------------------------------------------------
       PROGRESSO NA CONTA
    ----------------------------------------------------- */

    function uniao(a, b) {
        var r = (a || []).slice();
        (b || []).forEach(function (n) {
            if (r.indexOf(n) === -1) r.push(n);
        });
        return r.sort(function (x, y) { return x - y; });
    }

    function enviar(campos) {
        var linha = {
            user_id: sessao.user.id,
            nome: sessao.user.nome || sessao.user.email,
            email: sessao.user.email,
            ultimo_acesso: new Date().toISOString()
        };
        Object.keys(campos).forEach(function (k) { linha[k] = campos[k]; });

        return rest("progresso?on_conflict=user_id", {
            method: "POST",
            headers: { "Prefer": "resolution=merge-duplicates,return=minimal" },
            body: [linha]
        });
    }

    function sincronizar() {
        if (paginaAdmin || !sessao) {
            return Promise.resolve();
        }
        var uid = sessao.user.id;

        return rest("progresso?select=etapas,nome,criado_em,ultima_etapa&user_id=eq." + encodeURIComponent(uid))
            .then(function (linhas) {
                var linha = linhas && linhas[0];
                var servidor = (linha && linha.etapas) || [];
                var local = progresso ? progresso.ler() : [];
                var dono = lerLocal(CH_DONO);
                var lista;

                info.criado_em = linha ? linha.criado_em : new Date().toISOString();
                info.ultima_etapa = linha ? linha.ultima_etapa : null;

                if (linha && linha.nome && !sessao.user.nome) {
                    sessao.user.nome = linha.nome;
                    gravarLocal(CH_SESSAO, JSON.stringify(sessao));
                }

                if (!dono) {
                    /* progresso de antes do login: soma com a conta */
                    lista = uniao(local, servidor);
                } else if (dono === uid && lerLocal(CH_PENDENTE)) {
                    /* alteração feita sem conexão: vale a do navegador */
                    lista = local;
                } else {
                    lista = servidor;
                }

                gravarLocal(CH_DONO, uid);
                if (progresso) progresso.definir(lista);
                /* home: "Continuar de onde parei" usa a última etapa da conta (vale entre PCs) */
                if (progresso && progresso.definirUltima && !etapaDaPagina && linha && linha.ultima_etapa) {
                    progresso.definirUltima(linha.ultima_etapa);
                }
                if (etapaDaPagina) info.ultima_etapa = etapaDaPagina;
                desenharCartao();

                var campos = { etapas: lista };
                if (etapaDaPagina) campos.ultima_etapa = etapaDaPagina;
                return enviar(campos);
            })
            .then(function () {
                gravarLocal(CH_PENDENTE, null);
            }, function () {
                gravarLocal(CH_PENDENTE, "1");
            });
    }

    if (progresso) {
        progresso.aoAlterar(function (lista) {
            if (!sessao || paginaAdmin) return;
            if (contaCartao && !contaCartao.hidden) desenharCartao();
            gravarLocal(CH_PENDENTE, "1");
            enviar({ etapas: lista }).then(function () {
                gravarLocal(CH_PENDENTE, null);
            }, function () { /* tenta de novo no próximo acesso */ });
        });
    }


    /* -----------------------------------------------------
       TELA DE LOGIN
    ----------------------------------------------------- */

    var gate = null;
    var definirModo = null;

    /* endereço da home do site (destino do link de redefinição de senha) */
    function enderecoSite() {
        return location.origin + location.pathname.replace(/\/Assets\/[^\/]*$/i, "/").replace(/[^\/]*$/, "");
    }

    function criarLogin() {
        gate = document.createElement("div");
        gate.className = "conta-gate";
        gate.setAttribute("role", "dialog");
        gate.setAttribute("aria-modal", "true");
        gate.setAttribute("aria-labelledby", "contaTitulo");
        gate.innerHTML =
            '<div class="conta-caixa">' +
                '<p class="conta-marca">Formação HI Tecnologia</p>' +
                '<h2 id="contaTitulo">Acesse o treinamento</h2>' +
                '<div class="conta-abas" role="tablist">' +
                    '<button type="button" role="tab" class="conta-aba ativa" data-modo="entrar" aria-selected="true">Entrar</button>' +
                    '<button type="button" role="tab" class="conta-aba" data-modo="criar" aria-selected="false">Criar conta</button>' +
                '</div>' +
                '<p class="conta-explica" hidden></p>' +
                '<form class="conta-form" novalidate>' +
                    '<label class="conta-campo conta-campo-nome" hidden>Nome completo' +
                        '<input type="text" name="nome" autocomplete="name" maxlength="80">' +
                    '</label>' +
                    '<label class="conta-campo conta-campo-usuario"><span class="conta-rotulo-usuario">Usuário ou e-mail</span>' +
                        '<input type="text" name="usuario" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="80">' +
                    '</label>' +
                    '<label class="conta-campo conta-campo-email" hidden>E-mail' +
                        '<input type="email" name="email" autocomplete="email">' +
                    '</label>' +
                    '<label class="conta-campo conta-campo-senha"><span class="conta-rotulo-senha">Senha</span>' +
                        '<input type="password" name="senha" autocomplete="current-password" minlength="6" required>' +
                    '</label>' +
                    '<label class="conta-campo conta-campo-confirma" hidden>Repita a nova senha' +
                        '<input type="password" name="confirma" autocomplete="new-password" minlength="6">' +
                    '</label>' +
                    '<p class="conta-msg" role="alert" hidden></p>' +
                    '<button type="submit" class="btn conta-enviar">Entrar</button>' +
                '</form>' +
                '<button type="button" class="conta-link conta-esqueci">Esqueci minha senha</button>' +
                '<button type="button" class="conta-link conta-voltar" hidden>Voltar para o login</button>' +
                '<p class="conta-aviso">Seu nome, e-mail, as etapas concluídas e a data do último acesso ficam ' +
                'registrados para o acompanhamento do treinamento pela HI Tecnologia. ' +
                'O progresso que você já marcou neste navegador é mantido.</p>' +
            '</div>';
        document.body.appendChild(gate);

        var form = gate.querySelector(".conta-form");
        var titulo = gate.querySelector("#contaTitulo");
        var abas = gate.querySelector(".conta-abas");
        var explica = gate.querySelector(".conta-explica");
        var campoNome = gate.querySelector(".conta-campo-nome");
        var campoEmail = gate.querySelector(".conta-campo-email");
        var campoUsuario = gate.querySelector(".conta-campo-usuario");
        var rotuloUsuario = gate.querySelector(".conta-rotulo-usuario");
        var inputUsuario = form.elements.usuario;
        var campoSenha = gate.querySelector(".conta-campo-senha");
        var campoConfirma = gate.querySelector(".conta-campo-confirma");
        var rotuloSenha = gate.querySelector(".conta-rotulo-senha");
        var esqueci = gate.querySelector(".conta-esqueci");
        var voltar = gate.querySelector(".conta-voltar");
        var inputNome = form.elements.nome;
        var inputEmail = form.elements.email;
        var inputSenha = form.elements.senha;
        var inputConfirma = form.elements.confirma;
        var enviarBtn = gate.querySelector(".conta-enviar");
        var modo = "entrar";

        var TEXTO_BOTAO = { entrar: "Entrar", criar: "Criar conta", recuperar: "Enviar link", nova: "Salvar nova senha" };
        var TITULO = {
            entrar: "Acesse o treinamento",
            criar: "Acesse o treinamento",
            recuperar: "Recuperar senha",
            nova: "Defina uma nova senha"
        };
        var EXPLICA = {
            recuperar: "Informe o e-mail da sua conta. Você vai receber um link para criar uma nova senha.",
            nova: ""
        };

        /* entrar | criar | recuperar (pede o e-mail) | nova (volta pelo link do e-mail) */
        definirModo = function (m) {
            modo = m;
            var abasVisiveis = m === "entrar" || m === "criar";
            abas.hidden = !abasVisiveis;
            Array.prototype.forEach.call(gate.querySelectorAll(".conta-aba"), function (a) {
                var ativa = a.getAttribute("data-modo") === m;
                a.classList.toggle("ativa", ativa);
                a.setAttribute("aria-selected", ativa ? "true" : "false");
            });
            titulo.textContent = TITULO[m];
            explica.textContent = EXPLICA[m] || "";
            explica.hidden = !EXPLICA[m];
            campoNome.hidden = m !== "criar";
            campoUsuario.hidden = m !== "entrar" && m !== "criar";
            rotuloUsuario.textContent = m === "criar" ? "Usuário (letras, números, ponto, hífen ou _)" : "Usuário ou e-mail";
            inputUsuario.setAttribute("autocomplete", m === "criar" ? "off" : "username");
            campoEmail.hidden = m !== "criar" && m !== "recuperar";
            campoSenha.hidden = m === "recuperar";
            campoConfirma.hidden = m !== "nova";
            rotuloSenha.textContent = m === "nova" ? "Nova senha" : "Senha";
            inputSenha.setAttribute("autocomplete", m === "entrar" ? "current-password" : "new-password");
            esqueci.hidden = m !== "entrar";
            voltar.hidden = m !== "recuperar";
            enviarBtn.textContent = TEXTO_BOTAO[m];
            mensagem("");
        };

        Array.prototype.forEach.call(gate.querySelectorAll(".conta-aba"), function (aba) {
            aba.addEventListener("click", function () {
                definirModo(aba.getAttribute("data-modo"));
            });
        });

        esqueci.addEventListener("click", function () {
            definirModo("recuperar");
            inputEmail.focus();
        });

        voltar.addEventListener("click", function () {
            definirModo("entrar");
            inputUsuario.focus();
        });

        form.addEventListener("submit", function (ev) {
            ev.preventDefault();
            var nome = inputNome.value.trim();
            var email = inputEmail.value.trim().toLowerCase();
            var usuario = inputUsuario.value.trim().toLowerCase();
            var senha = inputSenha.value;
            var EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
            var USUARIO_OK = /^[a-z0-9._-]{3,30}$/;

            if (modo === "criar" && nome.length < 3) return mensagem("Informe seu nome completo.");
            if (modo === "criar" && !USUARIO_OK.test(usuario)) {
                return mensagem("Usuário inválido: use de 3 a 30 caracteres, só letras sem acento, números, ponto, hífen ou _.");
            }
            if (modo === "entrar" && !usuario) return mensagem("Informe seu usuário ou e-mail.");
            if (modo === "entrar" && usuario.indexOf("@") !== -1 && !EMAIL_OK.test(usuario)) return mensagem("Informe um e-mail válido.");
            if ((modo === "criar" || modo === "recuperar") && !EMAIL_OK.test(email)) return mensagem("Informe um e-mail válido.");
            if (modo !== "recuperar" && senha.length < 6) return mensagem("A senha precisa ter pelo menos 6 caracteres.");
            if (modo === "nova" && senha !== inputConfirma.value) return mensagem("As duas senhas não são iguais.");

            enviarBtn.disabled = true;
            enviarBtn.textContent = "Aguarde…";
            mensagem("");

            var pedido;
            if (modo === "recuperar") {
                pedido = chamar("/auth/v1/recover?redirect_to=" + encodeURIComponent(enderecoSite()), {
                    method: "POST",
                    body: { email: email }
                }).then(function () {
                    definirModo("entrar");
                    inputUsuario.value = email;
                    mensagem("Se existir uma conta com " + email + ", um link para criar uma nova senha foi enviado. " +
                        "Confira a caixa de entrada e o spam.", true);
                });
            } else if (modo === "nova") {
                pedido = token().then(function (t) {
                    return chamar("/auth/v1/user", { method: "PUT", body: { password: senha } }, t);
                }).then(function () {
                    form.reset();
                    definirModo("entrar");
                    entrou();
                });
            } else {
                pedido = (modo === "criar"
                    ? usuarioLivre(usuario).then(function (livre) {
                        if (!livre) throw new Error("USUARIO_EM_USO");
                        return chamar("/auth/v1/signup", {
                            method: "POST",
                            body: { email: email, password: senha, data: { nome: nome, usuario: usuario } }
                        });
                    })
                    : emailDoLogin(usuario).then(function (emailLogin) {
                        return chamar("/auth/v1/token?grant_type=password", {
                            method: "POST",
                            body: { email: emailLogin, password: senha }
                        });
                    })
                ).then(function (resp) {
                    if (!resp || !resp.access_token) {
                        throw new Error("Conta criada, mas o acesso ainda não foi liberado (confirmação de e-mail ativa). Fale com o administrador.");
                    }
                    guardarSessao(resp);
                    if (modo === "criar" && !sessao.user.nome) sessao.user.nome = nome;
                    form.reset();
                    entrou();
                });
            }

            pedido.catch(function (erro) {
                if (erro.message === "USUARIO_EM_USO") return mensagem("Este usuário já está em uso. Escolha outro.");
                if (erro.message === "USUARIO_SEM_CONFIG") {
                    return mensagem("O login por usuário ainda não está ativo. Entre com o seu e-mail.");
                }
                mensagem(/Conta criada/.test(erro.message) ? erro.message : traduzirErro(erro));
            }).then(function () {
                enviarBtn.disabled = false;
                enviarBtn.textContent = TEXTO_BOTAO[modo];
            });
        });
    }

    /* login por usuário: troca o usuário pelo e-mail da conta
       (função email_do_usuario no banco). Com "@" já é o e-mail. */
    function emailDoLogin(identificacao) {
        if (identificacao.indexOf("@") !== -1) return Promise.resolve(identificacao);
        return chamar("/rest/v1/rpc/email_do_usuario", {
            method: "POST",
            body: { p_usuario: identificacao }
        }).then(function (email) {
            if (!email) {
                var erro = new Error("Invalid login credentials");
                erro.status = 400;
                throw erro;
            }
            return email;
        }, function (erro) {
            if (erro.status === 404) throw new Error("USUARIO_SEM_CONFIG");
            throw erro;
        });
    }

    /* cadastro: confere se o usuário está livre (função usuario_disponivel) */
    function usuarioLivre(usuario) {
        return chamar("/rest/v1/rpc/usuario_disponivel", {
            method: "POST",
            body: { p_usuario: usuario }
        }).then(function (livre) {
            return livre !== false;
        }, function (erro) {
            /* bloco SQL ainda não rodado: segue o cadastro (o usuário fica
               guardado na conta e entra na tabela quando o SQL for rodado) */
            if (erro.status === 404) return true;
            throw erro;
        });
    }

    function mensagem(txt, ok) {
        var p = gate && gate.querySelector(".conta-msg");
        if (!p) return;
        p.textContent = txt;
        p.hidden = !txt;
        p.classList.toggle("ok", !!ok);
    }

    function mostrarLogin(txt, modo) {
        if (!gate) criarLogin();
        gate.hidden = false;
        document.documentElement.classList.add("conta-bloqueada");
        definirModo(modo || "entrar");
        mensagem(txt || "");
        removerUsuario();
        var campo = gate.querySelector(modo === "nova" ? 'input[name="senha"]' : 'input[name="usuario"]');
        if (campo) setTimeout(function () { campo.focus(); }, 50);
    }

    function esconderLogin() {
        if (gate) gate.hidden = true;
        document.documentElement.classList.remove("conta-bloqueada");
    }


    /* -----------------------------------------------------
       ÍCONE DA CONTA (canto inferior esquerdo) + CARTÃO
    ----------------------------------------------------- */

    var ETAPAS = [
        null,
        ["Fundamentos", "fundamentos.html"],
        ["HIstudio", "HIstudio.html"],
        ["Telemetria", "telemetria.html"],
        ["SPDSW", "spdsw.html"],
        ["PostgreSQL", "postgre_sql.html"],
        ["HIscada Pro", "HIscadapro.html"],
        ["Atendimento ao Cliente", "atendimento_ao_cliente.html"],
        ["MQTT", "mqtt.html"],
        ["GTON C SET e ESC717", "gtonC_e_esc.html"],
        ["GTON M", "gtonM.html"],
        ["GTON P", "gtonP.html"],
        ["IHMs Touch", "ihm_touch.html"],
        ["IHMs Alfanuméricas", "ihm_alfanumerica.html"],
        ["Rádios", "radios.html"],
        ["Conclusão", "etapa_final.html"]
    ];
    var PASTA = /\/Assets\/[^\/]*$/i.test(location.pathname) ? "" : "Assets/";

    /* dados vindos da conta (preenchidos em sincronizar) */
    var info = { criado_em: null, ultima_etapa: null, admin: false };
    var contaBotao = null;
    var contaCartao = null;

    function iniciais(nome) {
        var partes = String(nome || "?").trim().split(/\s+/);
        var r = partes[0].charAt(0) + (partes.length > 1 ? partes[partes.length - 1].charAt(0) : "");
        return r.toUpperCase();
    }

    function nomeEtapa(n) {
        return "Etapa " + n + ": " + ETAPAS[n][0];
    }

    function linkEtapa(n) {
        var a = document.createElement("a");
        a.href = comVersao(PASTA + ETAPAS[n][1]);
        a.textContent = nomeEtapa(n);
        return a;
    }

    function linha(pai, rotulo, conteudo) {
        var dt = document.createElement("dt");
        dt.textContent = rotulo;
        var dd = document.createElement("dd");
        if (typeof conteudo === "string") {
            dd.textContent = conteudo;
        } else {
            dd.appendChild(conteudo);
        }
        pai.appendChild(dt);
        pai.appendChild(dd);
    }

    function removerUsuario() {
        if (contaBotao) contaBotao.remove();
        if (contaCartao) contaCartao.remove();
        contaBotao = contaCartao = null;
    }

    function abrirCartao(abrir) {
        if (!contaCartao) return;
        contaCartao.hidden = !abrir;
        contaBotao.setAttribute("aria-expanded", abrir ? "true" : "false");
        if (abrir) desenharCartao();
    }

    function desenharCartao() {
        if (!contaCartao || !sessao) return;
        var u = sessao.user;
        var lista = progresso ? progresso.ler() : [];
        var total = progresso ? progresso.TOTAL : 15;
        var pct = Math.round(lista.length / total * 100);
        var atual = null;
        for (var n = 1; n <= total; n++) {
            if (lista.indexOf(n) === -1) { atual = n; break; }
        }
        var ultima = etapaDaPagina || info.ultima_etapa;

        contaCartao.innerHTML = "";

        var topo = document.createElement("div");
        topo.className = "conta-cartao-topo";
        var av = document.createElement("span");
        av.className = "conta-avatar";
        av.setAttribute("aria-hidden", "true");
        av.textContent = iniciais(u.nome || u.email);
        topo.appendChild(av);
        var quem = document.createElement("div");
        var nome = document.createElement("strong");
        nome.id = "contaCartaoNome";
        nome.textContent = u.nome || u.email;
        quem.appendChild(nome);
        var email = document.createElement("span");
        email.className = "conta-cartao-email";
        email.textContent = u.email;
        quem.appendChild(email);
        var status = document.createElement("span");
        status.className = "conta-cartao-status";
        status.textContent = info.admin ? "Conectado · Administrador" : "Conectado";
        quem.appendChild(status);
        topo.appendChild(quem);
        contaCartao.appendChild(topo);

        var prog = document.createElement("div");
        prog.className = "conta-cartao-progresso";
        prog.innerHTML = '<span></span><div class="progresso-trilha"><div class="progresso-barra"></div></div>';
        prog.querySelector("span").textContent = lista.length + " de " + total + " etapas concluídas (" + pct + "%)";
        prog.querySelector(".progresso-barra").style.width = pct + "%";
        contaCartao.appendChild(prog);

        var dl = document.createElement("dl");
        dl.className = "conta-cartao-dados";
        linha(dl, "Próxima etapa", atual ? linkEtapa(atual) : "Concluiu as 15 etapas");
        if (ultima) linha(dl, "Última etapa aberta", linkEtapa(ultima));
        if (info.criado_em) linha(dl, "Conta criada em", new Date(info.criado_em).toLocaleDateString("pt-BR"));
        contaCartao.appendChild(dl);

        var acoes = document.createElement("div");
        acoes.className = "conta-cartao-acoes";
        if (info.admin && !paginaAdmin) {
            var adm = document.createElement("a");
            adm.href = comVersao(PASTA + "admin.html");
            adm.className = "conta-cartao-adm";
            adm.textContent = "Painel ADM";
            acoes.appendChild(adm);
        }
        var sair = document.createElement("button");
        sair.type = "button";
        sair.className = "conta-sair";
        sair.textContent = "Sair";
        sair.addEventListener("click", function () {
            var t = sessao && sessao.access_token;
            if (t) chamar("/auth/v1/logout", { method: "POST" }, t).catch(function () {});
            apagarSessao();
            logado = false;
            info = { criado_em: null, ultima_etapa: null, admin: false };
            mostrarLogin();
        });
        acoes.appendChild(sair);
        contaCartao.appendChild(acoes);
    }

    function mostrarUsuario() {
        removerUsuario();
        var u = sessao.user;

        contaBotao = document.createElement("button");
        contaBotao.type = "button";
        contaBotao.className = "conta-icone";
        contaBotao.setAttribute("aria-haspopup", "dialog");
        contaBotao.setAttribute("aria-expanded", "false");
        contaBotao.setAttribute("aria-label", "Minha conta: " + (u.nome || u.email));
        contaBotao.title = "Conectado como " + (u.nome || u.email);
        contaBotao.innerHTML = '<span class="conta-avatar" aria-hidden="true"></span><span class="conta-online" aria-hidden="true"></span>';
        contaBotao.querySelector(".conta-avatar").textContent = iniciais(u.nome || u.email);

        contaCartao = document.createElement("div");
        contaCartao.className = "conta-cartao";
        contaCartao.setAttribute("role", "dialog");
        contaCartao.setAttribute("aria-labelledby", "contaCartaoNome");
        contaCartao.hidden = true;

        contaBotao.addEventListener("click", function (ev) {
            ev.stopPropagation();
            abrirCartao(contaCartao.hidden);
        });
        contaCartao.addEventListener("click", function (ev) { ev.stopPropagation(); });

        document.body.appendChild(contaCartao);
        document.body.appendChild(contaBotao);

        var dica = document.querySelector(".progresso-dica");
        if (dica) {
            dica.textContent = "Marque cada etapa como concluída no final da página dela. O progresso fica salvo na sua conta.";
        }
    }

    document.addEventListener("click", function () { abrirCartao(false); });
    document.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape" && contaCartao && !contaCartao.hidden) {
            abrirCartao(false);
            contaBotao.focus();
        }
    });

    function verificarAdmin() {
        return rest("admins?select=user_id&user_id=eq." + encodeURIComponent(sessao.user.id))
            .then(function (r) {
                info.admin = !!(r && r.length);
                if (contaCartao && !contaCartao.hidden) desenharCartao();
            }, function () { /* sem permissão ou sem rede */ });
    }

    function entrou() {
        logado = true;
        esconderLogin();
        mostrarUsuario();
        sincronizar();
        verificarAdmin();
        aoEntrar.forEach(function (fn) {
            try { fn(sessao.user); } catch (e) { /* ignora */ }
        });
    }


    /* -----------------------------------------------------
       INÍCIO
    ----------------------------------------------------- */

    window.FormacaoHIConta = {
        rest: rest,
        usuario: function () { return sessao ? sessao.user : null; },
        aoEntrar: function (fn) {
            aoEntrar.push(fn);
            if (logado) fn(sessao.user);
        }
    };

    /* volta pelo link do e-mail (redefinição de senha): o Supabase manda
       a sessão ou o erro no hash da URL (#access_token=...&type=recovery) */
    function lerRetornoEmail() {
        var h = location.hash.replace(/^#/, "");
        if (!/(^|&)(access_token|error_description|error_code)=/.test(h)) return null;
        var p = {};
        h.split("&").forEach(function (par) {
            var i = par.indexOf("=");
            if (i > 0) p[decodeURIComponent(par.slice(0, i))] = decodeURIComponent(par.slice(i + 1).replace(/\+/g, " "));
        });
        try {
            history.replaceState(null, "", location.pathname + location.search);
        } catch (e) {
            location.hash = "";
        }
        return p;
    }

    var retorno = lerRetornoEmail();

    if (retorno && retorno.access_token && retorno.refresh_token) {
        chamar("/auth/v1/user", {}, retorno.access_token).then(function (u) {
            guardarSessao({
                access_token: retorno.access_token,
                refresh_token: retorno.refresh_token,
                expires_at: Number(retorno.expires_at) || 0,
                expires_in: Number(retorno.expires_in) || 3600,
                user: u
            });
            if (retorno.type === "recovery") {
                mostrarLogin("", "nova");
            } else {
                entrou();
            }
        }, function () {
            mostrarLogin("Link inválido ou expirado. Peça um novo em \"Esqueci minha senha\".");
        });
    } else if (retorno) {
        mostrarLogin(/expired|otp_expired/i.test((retorno.error_code || "") + (retorno.error_description || ""))
            ? "O link expirou ou já foi usado. Peça um novo em \"Esqueci minha senha\"."
            : "Link inválido: " + (retorno.error_description || retorno.error_code || "erro desconhecido") + ".");
    } else if ((sessao = carregarSessao())) {
        token().then(entrou, function () {
            /* sem rede: segue com a sessão salva; renovar() já pede login se ela expirou */
            if (sessao) entrou();
        });
    } else {
        mostrarLogin();
    }

    /* volta pelo botão do navegador (bfcache) */
    window.addEventListener("pageshow", function (ev) {
        if (ev.persisted && sessao && !paginaAdmin) sincronizar();
    });

})();
