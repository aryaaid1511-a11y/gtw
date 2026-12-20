module.exports = { parse: s => { const b = String(s).split(/[\\/]/).pop(), i = b.lastIndexOf('.'); return { base: b, name: i > 0 ? b.slice(0, i) : b, ext: i > 0 ? b.slice(i) : '' }; } };
