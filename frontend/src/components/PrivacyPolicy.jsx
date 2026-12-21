// Modal com a política de privacidade (LGPD).
// IMPORTANTE: troque [SEU NOME/CNPJ] e [SEU E-MAIL] antes de publicar.
export default function PrivacyPolicy({ onClose }) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="privacy-title" onClick={onClose}>
      <div className="panel modal" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h2 id="privacy-title">Política de privacidade</h2>
          <button type="button" className="ghost" onClick={onClose} aria-label="Fechar">Fechar</button>
        </div>
        <p className="muted">Última atualização: 17/12/2026.</p>

        <p>
          O Draft é um protótipo de jogo de leilão de personagens, jogado em
          salas com amigos. Esta página explica, de forma simples, quais
          dados o jogo usa e por quê.
        </p>

        <h3>Quem é o responsável pelos dados</h3>
        <p>
          [SEU NOME/CNPJ], como responsável pelo projeto Draft (“nós”).
          Dúvidas ou pedidos sobre seus dados podem ser enviados para{' '}
          <a href="mailto:[SEU_EMAIL]">[SEU E-MAIL]</a>.
        </p>

        <h3>O que coletamos hoje</h3>
        <ul>
          <li><strong>Apelido</strong>: o nome que você digita para entrar numa sala. Não pedimos nome completo, e-mail, telefone ou documento para jogar.</li>
          <li><strong>Token técnico do navegador</strong>: um código aleatório guardado no armazenamento local (localStorage), não em cookie. Serve só para o servidor reconhecer o mesmo técnico se a página recarregar no meio de uma partida. Não identifica você fora do jogo.</li>
          <li><strong>Dados da partida</strong>: lances, elenco montado e resultado da disputa. Enquanto o jogo roda, isso fica só na memória do servidor. Quando o histórico e o ranking estiverem ativos, o resultado final (apelido, pontuação, elenco) passa a ficar salvo no banco para mostrar ranking e histórico de partidas públicas.</li>
          <li><strong>Dados técnicos básicos</strong>: endereço IP e informações de conexão, usados só por segurança (evitar abuso, limitar ações por segundo) e para o funcionamento do servidor.</li>
        </ul>

        <h3>O que ainda não existe (e vai pedir consentimento quando existir)</h3>
        <p>
          Anúncios, métricas de uso (analytics) e cosméticos pagos ainda não
          estão ativos. Quando entrarem no ar: atualizamos esta política,
          só carregamos os scripts correspondentes depois que você aceitar
          o aviso de cookies, e deixamos claro o que cada um coleta.
        </p>

        <h3>Cookies e armazenamento local</h3>
        <p>
          Hoje o Draft não usa cookies de rastreamento. Usamos só o
          armazenamento local do navegador para guardar o seu token técnico
          e preferências de interface (tema claro/escuro, mostrar ou ocultar
          as forças dos personagens). Nada disso é compartilhado com terceiros.
        </p>

        <h3>Com quem compartilhamos dados</h3>
        <p>
          Não vendemos nem compartilhamos seus dados com terceiros para
          fins de publicidade. Usamos provedores de hospedagem e, quando
          ativo, de banco de dados para fazer o jogo funcionar; eles
          processam os dados só para prestar esse serviço técnico.
        </p>

        <h3>Seus direitos (LGPD)</h3>
        <p>
          Você pode pedir, a qualquer momento, para saber quais dados temos
          sobre você, corrigir um dado errado, ou apagar seus dados (por
          exemplo, remover seu apelido do histórico/ranking). Basta
          escrever para <a href="mailto:[SEU_EMAIL]">[SEU E-MAIL]</a>.
        </p>

        <h3>Crianças e adolescentes</h3>
        <p>
          O Draft não é direcionado a menores de idade e não pede dados
          sensíveis para jogar. Caso saibamos que um menor enviou dados
          além do apelido, vamos removê-los.
        </p>

        <h3>Mudanças nesta política</h3>
        <p>
          Podemos atualizar este texto conforme o jogo evolui (por exemplo,
          ao lançar contas, pagamentos ou anúncios). A data no topo mostra a
          versão mais recente.
        </p>
      </div>
    </div>
  );
}