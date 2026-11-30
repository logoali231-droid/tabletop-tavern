import { useEffect, useMemo, useState } from 'react';
import { helpGroups, helpSections, helpStages, type HelpGroupId } from '../data/helpContent';
import Modal from './Modal';

interface Props {
  onStartTutorial: () => void;
  onClose: () => void;
}

export default function HelpModal({ onStartTutorial, onClose }: Props) {
  const [group, setGroup] = useState<HelpGroupId | 'all'>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return helpSections.filter((section) => {
      if (group !== 'all' && section.group !== group) return false;
      if (!q) return true;
      const haystack = (section.title + ' ' + section.items.map((i) => i.label + ' ' + i.text + ' ' + (i.example || '')).join(' ')).toLowerCase();
      return haystack.includes(q);
    });
  }, [group, query]);

  const jumpTo = (id: string) => {
    document.getElementById(`help-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    if (query.trim()) {
      // when searching, expand all groups
      setGroup('all');
    }
  }, [query]);

  return (
    <Modal title="Ajuda" icon="/icons/scroll.svg" size="wide" onClose={onClose}>
      <p className="modal-lead help-lead">
        <span>
          Um guia para consultar sem pressa: cada sistema em poucas linhas e um exemplo
          prático com os números do jogo. Use o mapa para ver a ordem em que as coisas
          aparecem, ou a busca para ir direto ao ponto.
        </span>
        <button type="button" className="btn btn-primary" onClick={onStartTutorial}>
          Rever tutorial
        </button>
      </p>

      <p className="credit-note">
        <strong>Altamente inspirado em Cookie Clicker.</strong> Este não é um idle genérico: construções,
        melhorias, dados dourados, conquistas e o prestígio seguem a escola do clássico de Orteil e
        Dashnet — a Taverna Insaciável e suas larvas são ideia própria. Projeto de fã, sem afiliação com
        os criadores.
      </p>

      <details className="help-map">
        <summary>Mapa de progressão — quando cada sistema aparece</summary>
        <ol className="help-map-list">
          {helpStages.map((stage) => (
            <li key={stage.title} className="help-map-item">
              <span className="help-map-when">{stage.when}</span>
              <strong>{stage.title}</strong>
              <span className="help-map-detail">{stage.detail}</span>
            </li>
          ))}
        </ol>
      </details>

      <div className="help-search-row">
        <input
          type="search"
          className="help-search"
          placeholder="Buscar no manual (ex.: híbrido, larva, publicar)…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Buscar no manual"
        />
      </div>

      <div className="help-groups">
        <button
          type="button"
          className={`help-group-btn${group === 'all' ? ' active' : ''}`}
          onClick={() => setGroup('all')}
        >
          Tudo
        </button>
        {helpGroups.map((g) => (
          <button
            key={g.id}
            type="button"
            className={`help-group-btn${group === g.id ? ' active' : ''}`}
            onClick={() => setGroup(g.id)}
            title={g.summary}
          >
            <img src={g.icon} alt="" className="game-icon" /> {g.title}
          </button>
        ))}
      </div>

      <div className="help-toc">
        {filtered.map((section) => (
          <button
            key={section.id}
            type="button"
            className="help-toc-btn"
            onClick={() => jumpTo(section.id)}
          >
            {section.title}
          </button>
        ))}
      </div>

      <div className="help-grid">
        {filtered.length === 0 ? (
          <p className="help-empty">Nada encontrado. Tente outra palavra.</p>
        ) : (
          filtered.map((section) => (
            <section className="help-section" key={section.id} id={`help-${section.id}`}>
              <h3>
                <img src={section.icon} alt="" className="game-icon" />
                {section.title}
                {section.unlock ? <span className="help-unlock">{section.unlock}</span> : null}
              </h3>
              <dl className="help-list">
                {section.items.map((item) => (
                  <div className="help-item" key={item.label}>
                    <dt>{item.label}</dt>
                    <dd>
                      {item.text}
                      {item.example ? (
                        <span className="help-example">
                          <strong>Exemplo</strong> {item.example}
                        </span>
                      ) : null}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))
        )}
      </div>
    </Modal>
  );
}
