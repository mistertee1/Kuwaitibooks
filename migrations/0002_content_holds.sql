CREATE TABLE content_holds(sha256 TEXT PRIMARY KEY, pdf_pages TEXT NOT NULL);
CREATE TRIGGER hold_existing AFTER INSERT ON content_holds BEGIN UPDATE inventory SET state='quarantined' WHERE sha256=NEW.sha256; END;
CREATE TRIGGER hold_new BEFORE INSERT ON inventory WHEN NEW.state='clean' AND EXISTS (SELECT 1 FROM content_holds WHERE sha256=NEW.sha256) BEGIN SELECT RAISE(ABORT,'content review required'); END;
CREATE TRIGGER hold_update BEFORE UPDATE OF state,sha256 ON inventory WHEN NEW.state='clean' AND EXISTS (SELECT 1 FROM content_holds WHERE sha256=NEW.sha256) BEGIN SELECT RAISE(ABORT,'content review required'); END;
INSERT INTO content_holds VALUES
('05b0a1b4191b197b6d8cf08ded4f555475a55430a74aee09167b397deccab362','23|26|30|72'),
('c5ae1c0a8e07740c6eedeed9eff4491cccf1d2b21d9c31d3ce369fa154633429','94'),
('2fb277ab251e6067261959d522d20e0a4e0c9c8c8594823a1bc5156fee9973a9','219'),
('3b6ce68a43b8d3629baa878dd82f6caf141f8b1a2c262953ac8b152d178db2a2','174');
