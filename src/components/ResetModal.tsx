import { GameState } from '../types';
import {
  CAMPAIGNS_PER_LEGEND,
  PUBLISH_MIN_CAMPAIGNS,
  getCampaignsUntilPublish,
  getFateGain,
  getLegendGain,
} from '../utils/game';
import { formatNumber } from '../utils/format';
import Modal from './Modal';

interface Props {
  kind: 'prestige' | 'publish';
  state: GameState;
  onConfirm: () => void;
  onClose: () => void;
}

/** Prévia numérica do reset: o que ganha, o que perde e o que fica. */
export default function ResetModal({ kind, state, onConfirm, onClose }: Props) {
  const prestige = kind === 'prestige';
  const fate = getFateGain(state);
  const legends = getLegendGain(state);
  const missingPublish = getCampaignsUntilPublish(state);

  const gainRows = prestige
    ? [
      [`+${formatNumber(fate)} Destino`, 'para gastar em bênçãos permanentes'],
      [`Campanha ${state.campaigns + 1}`, `multiplicador x${(1 + (state.campaigns + 1) * 0.1).toFixed(1)}`],
    ]
    : [
      [`+${formatNumber(legends)} Lendas`, 'cada uma vale +5% de produção e +5% de Destino'],
      ['+3 pontos de Editora', 'para a árvore permanente'],
      [`Publicação ${state.publicationsEarned + 1}`, 'a saga entra para sempre na sua biblioteca'],
    ];

  return (
    <Modal
      title={prestige ? 'Iniciar nova campanha?' : 'Publicar a saga?'}
      icon={prestige ? '/icons/fate.svg' : '/icons/crown.svg'}
      onClose={onClose}
    >
      <p className="modal-lead">
        {prestige
          ? 'A taverna fecha as portas desta campanha e reabre com as bênçãos que você já comprou.'
          : 'A saga inteira vira uma Lenda publicada. É o reset mais profundo do jogo.'}
      </p>

      <div className="reset-preview">
        <section className="reset-column gain">
          <h3>Você ganha</h3>
          {gainRows.map(([value, note]) => (
            <div className="reset-item" key={value}>
              <strong>{value}</strong>
              <span>{note}</span>
            </div>
          ))}
        </section>

        <section className="reset-column lose">
          <h3>Você perde</h3>
          <div className="reset-item">
            <strong>Jogadores, ouro, dados e inspiração</strong>
            <span>o saldo da campanha volta ao começo</span>
          </div>
          <div className="reset-item">
            <strong>Construções e melhorias</strong>
            <span>{prestige ? 'exceto o que a bênção Guardião das Histórias mantiver' : 'todas, sem exceção'}</span>
          </div>
          {!prestige ? (
            <div className="reset-item">
              <strong>Bênçãos e Destino</strong>
              <span>as Lendas e os pontos de Editora ficam</span>
            </div>
          ) : null}
        </section>

        <section className="reset-column keep">
          <h3>Você mantém</h3>
          <div className="reset-item">
            <strong>Conquistas e conquistas-sombra</strong>
            <span>a fama e os segredos nunca são perdidos</span>
          </div>
          <div className="reset-item">
            <strong>Dados, Estúdio, maestria e Editora</strong>
            <span>tudo o que foi comprado com Lendas ou Dados de Artífice</span>
          </div>
          <div className="reset-item">
            <strong>Regras, crônicas e Mesa do Dia</strong>
            <span>o diário e o desafio continuam valendo</span>
          </div>
        </section>
      </div>

      {!prestige && missingPublish > 0 ? (
        <p className="reset-warning">
          Faltam {missingPublish} campanha{missingPublish > 1 ? 's' : ''} para a publicação valer uma Lenda
          (mínimo de {PUBLISH_MIN_CAMPAIGNS}, e cada {CAMPAIGNS_PER_LEGEND} campanhas viram 1 Lenda).
        </p>
      ) : null}

      <div className="reset-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        <button type="button" className="btn btn-danger" onClick={onConfirm}>
          {prestige ? `Resetar por +${formatNumber(fate)} Destino` : `Publicar por +${formatNumber(legends)} Lendas`}
        </button>
      </div>
    </Modal>
  );
}
