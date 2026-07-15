// Keep every opportunity inside the six-stage board model, including direct DB writes.
module.exports = {
  up(db) {
    const invalid = db.prepare(`
      SELECT id, pipe_stage
      FROM opportunities
      WHERE pipe_stage IS NULL
         OR typeof(pipe_stage) <> 'integer'
         OR pipe_stage < 1
         OR pipe_stage > 6
      LIMIT 1
    `).get();

    if (invalid) {
      throw new Error(`Invalid opportunity pipe_stage before guard migration: ${invalid.id} -> ${invalid.pipe_stage}`);
    }

    db.exec(`
      CREATE TRIGGER IF NOT EXISTS opportunities_pipe_stage_insert_guard
      BEFORE INSERT ON opportunities
      WHEN NEW.pipe_stage IS NULL
        OR typeof(NEW.pipe_stage) <> 'integer'
        OR NEW.pipe_stage < 1
        OR NEW.pipe_stage > 6
      BEGIN
        SELECT RAISE(ABORT, 'opportunities.pipe_stage must be between 1 and 6');
      END;

      CREATE TRIGGER IF NOT EXISTS opportunities_pipe_stage_update_guard
      BEFORE UPDATE OF pipe_stage ON opportunities
      WHEN NEW.pipe_stage IS NULL
        OR typeof(NEW.pipe_stage) <> 'integer'
        OR NEW.pipe_stage < 1
        OR NEW.pipe_stage > 6
      BEGIN
        SELECT RAISE(ABORT, 'opportunities.pipe_stage must be between 1 and 6');
      END;
    `);
  },
};
