# DeflexAI

### Machine Learning para deflexão de chamados de TI

**Pesquisa acadêmica · Engenharia da Computação · Universidade Potiguar · 2026**

Uma interface para apresentar como Processamento de Linguagem Natural e classificação supervisionada podem apoiar a triagem e o autoatendimento de suporte técnico no **Nível 0**.

Este repositório, `DeflexIA`, reúne o **site de apresentação do TCC**, uma demonstração didática do pipeline e um laboratório conectado a uma API externa.

> **Escopo:** este é o frontend, desenvolvido com HTML, CSS e JavaScript puro. O notebook, o dataset, os modelos treinados e a API Flask **não estão incluídos**. A pesquisa pode ser explorada sem backend; a classificação no laboratório exige uma API disponível.

[Sobre o trabalho](#sobre-o-trabalho) · [Funcionalidades](#funcionalidades) · [Estrutura](#estrutura-do-projeto) · [Executar](#executar-localmente) · [API](#integração-com-a-api) · [Resultados](#resultados-reportados) · [Publicar](#publicação)

## Sobre o trabalho

O TCC **“Modelo de Machine Learning para Deflexão de Chamados de TI”** investiga como interpretar descrições de incidentes em português para classificar sua categoria e urgência. A classificação alimenta um motor de regras que oferece orientações de troubleshooting ou simula um encaminhamento ao suporte humano.

**Deflexão**, neste contexto, é a tentativa de resolver uma demanda por autoatendimento antes da abertura ou do encaminhamento de um chamado à equipe técnica. O projeto segue a abordagem *Shift-Left*: antecipar orientações para o primeiro ponto de contato.

### Autoria

| Papel | Responsável |
| --- | --- |
| Autores | Daniela Brito da Silva e Raffael Morais Dutra |
| Orientador | Prof. Sidney Rodrigues |
| Instituição | Universidade Potiguar |
| Curso | Engenharia da Computação |
| Ano | 2026 |

## Funcionalidades

- **Apresentação da pesquisa:** contexto, metodologia, resultados, limitações e próximos passos.
- **Pipeline em seis etapas:** mensagem, vetorização, classificação, retorno, decisão N0 e resposta.
- **Controles da demonstração:** iniciar, pausar, avançar, voltar e reiniciar; escolha entre resolução no N0 e encaminhamento ao N1.
- **Prévia local de termos:** separação em unigramas e bigramas, sem executar classificação ou enviar o texto à API.
- **Laboratório de classificação:** conversa com a API Flask, exemplos prontos e opções de troubleshooting retornadas pelo servidor.
- **Inspetor da resposta:** categoria, urgência, tempo HTTP e JSON retornado, com opção de cópia.
- **Endpoint configurável:** endereço da API salvo no `localStorage` do navegador.
- **Interface responsiva:** navegação móvel, foco visível, regiões de status e respeito à preferência por movimento reduzido na demonstração.

> O pipeline é uma **simulação explicativa**, com exemplos e pesos ilustrativos. Já o laboratório consulta o servidor configurado e não fabrica previsões quando a conexão falha.

## Arquitetura da pesquisa

```text
Descrição do incidente em português
                │
                ▼
       API Flask externa ao site
                │
        ┌───────┴────────┐
        ▼                ▼
     Categoria        Urgência
  TF-IDF híbrido    TF-IDF palavras
    LinearSVC        LinearSVC
     C = 0,25          C = 1
        └───────┬────────┘
                ▼
         Motor de regras
                │
                ▼
  Orientação N0 ou encaminhamento simulado
```

O classificador de **categoria** combina palavras de 1–2 gramas e caracteres de 3–5 gramas por `FeatureUnion`. O de **urgência** utiliza palavras de 1–2 gramas. Ambos usam `LinearSVC`; não se trata de um chatbot generativo ou de uma integração com um LLM.

### Categorias e urgências

| Categorias | Identificador da API |
| --- | --- |
| Acesso à conta | `acesso_conta` |
| Conectividade | `conectividade_basica` |
| Hardware — computador | `hardware_pc` |
| Hardware — periférico | `hardware_periferico` |
| Saudação | `saudacao` |
| Agradecimento | `agradecimento` |

As urgências previstas são `baixa`, `media`, `alta` e `urgente`. O identificador `sistema` é reservado a respostas do motor de regras, não a uma nova inferência.

## Tecnologias

| Camada | Tecnologias |
| --- | --- |
| Frontend deste repositório | HTML5, CSS3 e JavaScript, sem frameworks |
| Comunicação | Fetch API, JSON e `AbortController` |
| Configuração local | `localStorage` |
| Pesquisa e backend externos | Python, Flask, TF-IDF, LinearSVC e ferramentas do scikit-learn |

O site não exige instalação de pacotes, etapa de build, CDN ou fontes externas.

## Estrutura do projeto

```text
DeflexIA/
├── .gitignore      # Credenciais, ambientes locais, caches e artefatos de ML
├── LICENSE         # Licença Apache 2.0
├── README.md       # Contexto acadêmico, arquitetura e instruções de uso
├── index.html      # Página da pesquisa, pipeline e laboratório
├── style.css       # Identidade visual, layouts e responsividade
├── script.js       # Chat, endpoint, requisições e tratamento das respostas
└── pipeline.js     # Demonstração em etapas e prévia local de termos
```

A estrutura permanece intencionalmente simples: os recursos são carregados diretamente pelo HTML, sem empacotador.

## Executar localmente

### 1. Obter o projeto

```bash
git clone https://github.com/Raffae2679/DeflexIA.git
cd DeflexIA
```

### 2. Servir o frontend

Com Python 3 instalado:

```bash
python -m http.server 8000 --bind 127.0.0.1
```

Abra **http://127.0.0.1:8000**. Como alternativa, utilize o Live Server do VS Code.

Esse servidor é somente para desenvolvimento local. As seções da pesquisa e a demonstração do pipeline não dependem da API.

### 3. Conectar o laboratório, se houver backend disponível

1. No ambiente separado da pesquisa, execute o treinamento/exportação de `modelo_categoria.pkl` e `modelo_urgencia.pkl` a partir de `Testes_Modelo.ipynb`.
2. Inicie apenas uma instância da API Flask. No notebook original, a implementação de troubleshooting é indicada como **Modelo 2**, com `EXECUTAR_API = True`.
3. No site, acesse **Testar modelos → Configurar conexão com a API**.
4. Informe o endpoint e salve. O padrão é `http://127.0.0.1:5000/api/classificar`.
5. Envie uma descrição ou selecione um exemplo. Salvar a URL não testa a conexão; o teste acontece no envio.

O endereço base do servidor ou `/api` também é aceito: a interface completa a rota `/api/classificar`. O frontend mantém a configuração no navegador; ela não publica nem inicia o backend.

## Integração com a API

### Requisição

```http
POST /api/classificar
Content-Type: application/json
Accept: application/json
```

```json
{
  "descricao": "Não consigo acessar minha conta, minha senha expirou.",
  "urgencia": ""
}
```

- `descricao`: texto informado ou opção de troubleshooting selecionada, com limite de 2.000 caracteres na interface.
- `urgencia`: última urgência válida prevista na conversa; começa vazia e é limpa ao reiniciar o chat. O backend deve validar esse contexto.

### Resposta esperada

Exemplo **ilustrativo do contrato**, não uma inferência executada:

```json
{
  "ia_analise": {
    "categoria": "acesso_conta",
    "urgencia": "media"
  },
  "acao_bot": {
    "mensagem": "Você deseja redefinir a senha?",
    "opcoes": [
      "Sim, enviar link",
      "O problema é outro"
    ]
  }
}
```

As opções retornadas são enviadas exatamente como texto em `descricao`. Respostas com categoria `sistema` não substituem a urgência da última classificação.

As requisições têm timeout de **20 segundos**. Falhas HTTP, conexão indisponível e respostas incompatíveis geram uma mensagem de erro, sem previsão local de fallback. Reiniciar o chat cancela a requisição pendente.

### Cuidados de integração e privacidade

- O laboratório envia a descrição e o contexto de urgência ao **endpoint configurado**. Não informe senhas, dados pessoais ou informações corporativas reais.
- A prévia de termos do pipeline é local; transferir seu texto para o laboratório não o envia automaticamente.
- Não coloque chaves, senhas ou credenciais no JavaScript ou na URL da API.
- Em produção, publique a API com HTTPS e configure CORS para a origem do frontend. O GitHub Pages não executa Flask.
- URLs temporárias de túnel podem mudar ou retornar páginas intermediárias em vez de JSON.
- No backend original, revise o fallback de categoria/urgência fixas quando os modelos não são carregados: prefira HTTP `503` com `{"erro":"Modelos indisponíveis"}`.
- Confira a interpolação de `{urgencia}` nas mensagens de resolução do fluxo `hardware_pc`. O frontend envia o contexto, mas o servidor precisa validá-lo e formatar a resposta.
- Proteções de produção, como autenticação quando necessária, validação de entrada e limitação de requisições, pertencem também ao backend.

## Resultados reportados

Os números abaixo são reproduzidos dos materiais acadêmicos e da apresentação do site. **Não foram recalculados por este repositório**, que não contém o treinamento ou os dados necessários para reproduzir os experimentos.

A base descrita tem **3.600 registros sintéticos**, seis categorias equilibradas e 90 famílias de descrições. A divisão reportada utiliza 2.880 registros para treino e 720 para teste, mantendo famílias separadas. A seleção de configuração utiliza `StratifiedGroupKFold` com cinco folds e `GridSearchCV` somente no treino.

| Indicador | Resultado reportado | Contexto |
| --- | --- | --- |
| Acurácia de categoria — modelo híbrido | 71,11% | 720 registros de teste por famílias |
| F1 macro de categoria | 70,13% | Teste reservado |
| Acurácia de categoria — teste externo | 73,33% | 120 frases sintéticas redigidas separadamente |
| Acurácia de urgência | 100% | Teste sintético de 720 registros |
| Inferência média dos pipelines | 0,96 ms | Medição no notebook, sem equivalência com o tempo HTTP |

### Limitações

- Dados sintéticos não comprovam desempenho em chamados reais.
- A urgência reutiliza padrões presentes na geração dos dados; o resultado de 100% não demonstra generalização em produção.
- A própria apresentação registra um teste manual com “Meu computador não liga e precisa ser urgente” classificado com urgência baixa.
- A diferenciação entre classes de hardware é um ponto de melhoria.
- Os pesos TF-IDF e o gráfico 2D da demonstração são ilustrativos; `LinearSVC` não fornece probabilidades diretamente.
- Envio de e-mail, abertura e escalonamento de chamados são simulados, sem integração com sistemas de produção.
- **Não foi comprovada uma taxa operacional de deflexão**, redução de MTTR ou melhoria de satisfação.
- O tempo HTTP do laboratório inclui rede e servidor; não representa a latência isolada de inferência.

## Publicação

O frontend pode ser hospedado em qualquer serviço de arquivos estáticos. Para publicar no **GitHub Pages**:

1. No repositório, abra **Settings → Pages**.
2. Em **Build and deployment**, escolha **Deploy from a branch**.
3. Selecione a branch **`main`** e a pasta **`/ (root)`**, depois salve.
4. Aguarde a publicação e utilize o endereço informado pelo GitHub.

A publicação do site não disponibiliza os modelos. Configure no laboratório uma API HTTPS acessível ou ajuste `DEFAULT_ENDPOINT` no início de `script.js` antes de publicar. Sem backend, a pesquisa e o pipeline continuam disponíveis, mas o laboratório não executa inferências.

## Materiais de origem

Referências utilizadas na elaboração da apresentação, **não incluídas neste repositório**:

- `Testes_Modelo.ipynb` — dataset, treinamento e API experimental.
- `TCC - Versão final - Redação revisada.docx`.
- `TCC_formatado_revisao (1).docx`.
- `APRESENTAÇÃO TCC_20261207_172323_0000.pptx`.
- `Apresentação TCC - Defesa.pptx`.

DeflexAI é a identidade de apresentação do site e não substitui o título acadêmico do trabalho.

## Licença

Este repositório utiliza a **Apache License 2.0**, conforme o arquivo [LICENSE](LICENSE), preservado da criação do repositório.
