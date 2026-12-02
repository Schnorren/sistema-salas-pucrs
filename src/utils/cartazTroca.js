// Cartaz A4 de troca de sala (janela de impressão). Fonte única do layout —
// usado pelo formulário ("Salvar e imprimir"), pelo painel da aula e pela
// lista de trocas ("Reimprimir"). Função pura (sem import de asset): os logos
// chegam por parâmetro, então dá para testar no `node --test`.
//
// Tudo o que entra no HTML passa por escaparHtml: os dados vêm do formulário
// e de registros gravados por outros usuários, e a janela é about:blank da
// MESMA origem do sistema (teria acesso à sessão).
import { escaparHtml } from './html.js';
import { dataPorExtenso } from './aulasDoDia.js';

const DAYS_EN = { Segunda: 'Monday', 'Terça': 'Tuesday', Quarta: 'Wednesday', Quinta: 'Thursday', Sexta: 'Friday', 'Sábado': 'Saturday', Domingo: 'Sunday' };
const MESES_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// "Monday, November 9, 2026"
const dataEmIngles = (dia, iso) => {
  const [a, m, d] = String(iso || '').split('-').map(Number);
  return a && m && d ? `${DAYS_EN[dia] || dia}, ${MESES_EN[m - 1]} ${d}, ${a}` : (DAYS_EN[dia] || dia || '');
};

// Prédio e sala de destino são texto livre e dividem a folha lado a lado: o
// corpo da letra diminui conforme o texto cresce, para não estourar o bloco.
const tamanhoDoDestino = (texto) => {
  const n = texto.length;
  if (n <= 3) return 130;
  if (n === 4) return 104;
  if (n <= 6) return 72;
  if (n <= 10) return 48;
  return 34;
};

// Logo do Living 360 só para o prédio 15; nos demais, o nome do prédio em texto.
const ehLiving360 = (nomePredio) => /living\s*360/i.test(nomePredio) || /(^|\D)15(\D|$)/.test(nomePredio);

/**
 * @param {object} p
 * @param {string} p.nomeAula       nome impresso da disciplina
 * @param {string} [p.codCred]
 * @param {string} [p.professor]
 * @param {string} p.predioDestino
 * @param {string} p.salaDestino
 * @param {string} p.salaOrigem
 * @param {boolean} [p.semAula]     "não haverá aula": sem destino, a frase ocupa o lugar dele
 * @param {string} [p.aviso]        recado opcional em destaque ("Ponto de encontro na Panvel")
 * @param {string} p.periodos       "LM" (só os períodos que mudam)
 * @param {string} p.horario        "19:15 às 20:45"
 * @param {string} p.dia            "Segunda"
 * @param {string} p.dataAula       "2026-11-09"
 * @param {string} [p.nomePredio]   prédio ativo (cabeçalho)
 * @param {{pucrs: string, living360: string}} p.logos
 * @param {string} [p.geradoEm]     carimbo no rodapé (default: agora em Brasília)
 */
export function gerarHtmlCartaz(p) {
  const nomeAula      = escaparHtml(String(p.nomeAula ?? '').trim());
  const codCred       = escaparHtml(String(p.codCred ?? '').trim());
  const professor     = escaparHtml(String(p.professor ?? '').trim());
  const predioTexto   = String(p.predioDestino ?? '').trim();
  const salaTexto     = String(p.salaDestino ?? '').trim();
  const predioDestino = escaparHtml(predioTexto);
  const salaDestino   = escaparHtml(salaTexto);
  const aviso         = escaparHtml(String(p.aviso ?? '').trim());
  const semAula       = !!p.semAula;
  const tituloJanela  = semAula ? 'Aviso de Aula' : 'Aviso de Troca de Sala';
  const periodos      = escaparHtml(p.periodos);
  const horario       = escaparHtml(p.horario);
  const salaOrigem    = escaparHtml(p.salaOrigem);
  // Data por extenso: o cartaz fica na porta e precisa dizer que a troca vale
  // só para aquele dia ("Segunda-feira, 09/11/2026").
  const diaPorExtenso = dataPorExtenso(p.dia, p.dataAula);
  const dataAula      = escaparHtml(diaPorExtenso.charAt(0).toUpperCase() + diaPorExtenso.slice(1));
  const dataAulaEN    = escaparHtml(dataEmIngles(p.dia, p.dataAula));
  const nomePredio    = String(p.nomePredio ?? '');
  const logoPucrs     = escaparHtml(p.logos?.pucrs);
  const marcaPredio   = ehLiving360(nomePredio)
    ? `<img class="header-logo-living360" src="${escaparHtml(p.logos?.living360)}" alt="Living 360" />`
    : (nomePredio ? `<div class="header-predio">${escaparHtml(nomePredio)}</div>` : '');
  // "Gerado em" no fuso da PUCRS, não no do browser (regra do projeto)
  const geradoEm      = escaparHtml(p.geradoEm ?? new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }));

  // Linha em inglês — só inclui os campos preenchidos
  const partesEN = [`Class: ${nomeAula}`];
  if (codCred)   partesEN.push(`Code/Credits: ${codCred}`);
  if (professor) partesEN.push(`Instructor: ${professor}`);
  partesEN.push(semAula
    ? `There will be NO CLASS in Room ${salaOrigem}`
    : `has been moved from Room ${salaOrigem} to Building ${predioDestino}, Room ${salaDestino}`);
  partesEN.push(`${dataAulaEN} only · Periods: ${periodos} (${horario.replace(' às ', ' to ')})`);
  const linhaEN = partesEN.join(' · ');

  const blocoCodCred   = codCred   ? `
      <div class="field">
        <div class="field-label">COD / CRED</div>
        <div class="field-value small">${codCred}</div>
      </div>` : '';

  const blocoProfessor = professor ? `
      <div class="field">
        <div class="field-label">PROFESSOR</div>
        <div class="field-value">${professor}</div>
      </div>` : '';

  const blocoAviso = aviso ? `
              <div class="aviso-box">
                <div class="aviso-label">Aviso</div>
                <div class="aviso-texto">${aviso}</div>
              </div>` : '';

  const blocoDestino = semAula ? `
              <div class="destino-section sem-aula">
                <div class="sem-aula-texto">Não haverá<br>aula</div>
                <div class="sem-aula-data">${dataAula}</div>
              </div>` : `
              <!-- Destino — Prédio primeiro, depois Sala -->
              <div class="destino-section">
                <div class="destino-label">Foi transferida para</div>
                <div class="destino-grade">
                  <div class="destino-bloco">
                    <div class="destino-titulo">Prédio</div>
                    <div class="destino-numero" style="font-size: ${tamanhoDoDestino(predioTexto)}px">${predioDestino}</div>
                  </div>
                  <div class="destino-bloco">
                    <div class="destino-titulo">Sala</div>
                    <div class="destino-numero" style="font-size: ${tamanhoDoDestino(salaTexto)}px">${salaDestino}</div>
                  </div>
                </div>
              </div>`;

  return `
      <!DOCTYPE html>
      <html lang="pt-BR">
        <head>
          <meta charset="UTF-8">
          <title>${tituloJanela}</title>
          <style>
            @page { size: A4 portrait; margin: 0; }
            * { box-sizing: border-box; margin: 0; padding: 0; }

            body {
              font-family: 'Arial', sans-serif;
              width: 210mm;
              min-height: 297mm;
              background: #fff;
              color: #0f172a;
              display: flex;
              align-items: stretch;
            }

            .page {
              width: 100%;
              min-height: 297mm;
              display: flex;
              flex-direction: column;
            }

            /* Cabeçalho — logos PUCRS + Living 360 */
            .header {
              background: #fff;
              padding: 18px 36px;
              display: flex;
              align-items: center;
              gap: 24px;
              border-bottom: 4px solid #003DA5;
            }

            .header-logo-pucrs { height: 48px; width: auto; display: block; }
            .header-logo-living360 { height: 42px; width: auto; display: block; }
            .header-predio { font-size: 26px; font-weight: 800; color: #003DA5; letter-spacing: -0.3px; }

            .header-divider-v {
              width: 1px;
              height: 42px;
              background: #CBD5E1;
              flex-shrink: 0;
            }

            /* Faixa vermelha de atenção */
            .atencao-bar {
              background: #DC2626;
              padding: 18px 36px;
              display: flex;
              align-items: center;
              gap: 14px;
            }
            .atencao-icon { font-size: 36px; line-height: 1; }
            .atencao-text {
              font-size: 36px;
              font-weight: 900;
              color: #fff;
              letter-spacing: 2px;
              text-transform: uppercase;
            }

            /* Corpo */
            .body {
              flex: 1;
              padding: 32px 36px;
              display: flex;
              flex-direction: column;
              gap: 24px;
            }

            /* Seção da aula */
            .aula-section {
              background: #F8FAFC;
              border: 2px solid #E2E8F0;
              border-left: 6px solid #003DA5;
              border-radius: 8px;
              padding: 20px 24px;
              display: flex;
              flex-direction: column;
              gap: 14px;
            }

            .field-label {
              font-size: 10px;
              font-weight: 700;
              color: #64748B;
              letter-spacing: 1.5px;
              text-transform: uppercase;
              margin-bottom: 3px;
            }

            .field-value {
              font-size: 26px;
              font-weight: 800;
              color: #0F172A;
              text-transform: uppercase;
              line-height: 1.2;
            }

            .field-value.small { font-size: 18px; }

            .divider {
              border: none;
              border-top: 1px solid #E2E8F0;
            }

            /* Caixa destino — Prédio e depois Sala, lado a lado e do mesmo tamanho */
            .destino-section {
              background: linear-gradient(135deg, #DC2626 0%, #9B1C1C 100%);
              border-radius: 12px;
              padding: 26px 24px 30px;
              display: flex;
              flex-direction: column;
              align-items: center;
              gap: 18px;
              text-align: center;
            }

            .destino-label {
              font-size: 22px;
              font-weight: 800;
              color: #fff;
              letter-spacing: 2px;
              text-transform: uppercase;
            }

            .destino-grade {
              display: grid;
              grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
              gap: 18px;
              width: 100%;
            }

            .destino-bloco {
              background: #fff;
              border-radius: 10px;
              overflow: hidden;
              display: flex;
              flex-direction: column;
            }

            .destino-titulo {
              background: #0F172A;
              color: #fff;
              font-size: 32px;
              font-weight: 900;
              letter-spacing: 6px;
              text-transform: uppercase;
              padding: 12px 6px;
            }

            .destino-numero {
              flex: 1;
              display: flex;
              align-items: center;
              justify-content: center;
              min-height: 190px;
              padding: 8px;
              font-weight: 900;
              line-height: 1;
              letter-spacing: -2px;
              color: #0F172A;
              overflow-wrap: anywhere;
            }

            /* Não haverá aula */
            .destino-section.sem-aula { padding: 44px 24px; }
            .sem-aula-texto { font-size: 92px; font-weight: 900; color: #fff; line-height: 1.05; text-transform: uppercase; }
            .sem-aula-data { background: #fff; color: #0F172A; border-radius: 10px; font-size: 30px; font-weight: 900; padding: 14px 28px; }

            /* Aviso opcional */
            .aviso-box {
              border: 4px solid #0F172A;
              border-radius: 10px;
              background: #FEF08A;
              padding: 12px 20px 16px;
              text-align: center;
            }

            .aviso-label {
              font-size: 13px;
              font-weight: 800;
              letter-spacing: 3px;
              text-transform: uppercase;
              margin-bottom: 6px;
            }

            .aviso-texto {
              font-size: 30px;
              font-weight: 900;
              line-height: 1.2;
              overflow-wrap: anywhere;
            }

            /* Badge de períodos */
            .periodos-section {
              display: flex;
              justify-content: center;
            }

            .periodos-badge {
              background: #003DA5;
              color: #fff;
              font-size: 17px;
              font-weight: 700;
              padding: 12px 28px;
              border-radius: 50px;
              letter-spacing: 0.5px;
              text-align: center;
            }

            /* Linha em inglês */
            .en-line {
              font-size: 10px;
              color: #94A3B8;
              text-align: center;
              font-style: italic;
              line-height: 1.6;
              padding: 0 20px;
            }

            /* Rodapé */
            .footer {
              background: #F1F5F9;
              border-top: 2px solid #E2E8F0;
              padding: 12px 36px;
              display: flex;
              justify-content: space-between;
              align-items: center;
            }

            .footer-left { font-size: 10px; color: #64748B; }
            .footer-right { font-size: 10px; color: #94A3B8; font-style: italic; }

            /* Muito texto (nome longo, professor, aviso): aperta para caber numa folha.
               Ligado pelo script abaixo só quando a página passaria de um A4. */
            .denso .header { padding: 12px 36px; }
            .denso .atencao-bar { padding: 12px 36px; }
            .denso .atencao-text { font-size: 28px; }
            .denso .body { padding: 18px 36px; gap: 14px; }
            .denso .aula-section { padding: 12px 20px; gap: 7px; }
            .denso .field-value { font-size: 19px; }
            .denso .field-value.small { font-size: 15px; }
            .denso .destino-section { padding: 16px 20px 18px; gap: 12px; }
            .denso .destino-numero { min-height: 140px; }
            .denso .destino-section.sem-aula { padding: 24px 20px; }
            .denso .sem-aula-texto { font-size: 72px; }
            .denso .aviso-texto { font-size: 24px; }

            @media print {
              body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            }
          </style>
        </head>
        <body>
          <div class="page">

            <!-- Cabeçalho — logo PUCRS + marca do prédio (Living 360 ou nome) -->
            <div class="header">
              <img class="header-logo-pucrs" src="${logoPucrs}" alt="PUCRS" />
              ${marcaPredio ? `<div class="header-divider-v"></div>${marcaPredio}` : ''}
            </div>

            <!-- Faixa de atenção -->
            <div class="atencao-bar">
              <div class="atencao-icon">⚠</div>
              <div class="atencao-text">Atenção — ${tituloJanela}</div>
            </div>

            <!-- Corpo -->
            <div class="body">

              <!-- Dados da aula -->
              <div class="aula-section">
                <div class="field">
                  <div class="field-label">Aula</div>
                  <div class="field-value">${nomeAula}</div>
                </div>
                ${blocoCodCred ? `<hr class="divider">${blocoCodCred}` : ''}
                ${blocoProfessor ? `<hr class="divider">${blocoProfessor}` : ''}
                <hr class="divider">
                <div class="field">
                  <div class="field-label">${semAula ? 'Sala' : 'Sala de Origem'}</div>
                  <div class="field-value small">Sala ${salaOrigem}</div>
                </div>
              </div>

              ${blocoDestino}
              ${blocoAviso}

              <!-- Períodos -->
              <div class="periodos-section">
                <div class="periodos-badge">
                  ${semAula ? '' : `${dataAula} &nbsp;·&nbsp; `}PERÍODOS: ${periodos} &nbsp;·&nbsp; ${horario}
                </div>
              </div>

              <!-- Linha em inglês -->
              <div class="en-line">${linhaEN}</div>

            </div>

            <!-- Rodapé -->
            <div class="footer">
              <div class="footer-left">Secretaria Acadêmica — PUCRS</div>
              <div class="footer-right">Gerado em ${geradoEm}</div>
            </div>

          </div>
          <script>
            // print() é assíncrono em alguns navegadores — fechar a janela logo
            // após chamá-lo cancelava o diálogo. onafterprint fecha só ao concluir
            // (ou cancelar) a impressão.
            window.onload = () => {
              // 297mm ≈ 1123px: acima disso sairia uma segunda folha
              if (document.body.scrollHeight > 1124) document.body.classList.add('denso');
              window.focus();
              window.print();
            };
            window.onafterprint = () => window.close();
          </script>
        </body>
      </html>
    `;
}

// Abre a janela de impressão com o cartaz. Devolve false se o navegador
// bloqueou o pop-up (quem chama avisa o usuário).
export function imprimirCartazTroca(dados) {
  const janela = window.open('', '', 'width=794,height=1123');
  if (!janela) return false;
  janela.document.write(gerarHtmlCartaz(dados));
  janela.document.close();
  return true;
}
