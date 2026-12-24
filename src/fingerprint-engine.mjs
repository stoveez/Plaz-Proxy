// fingerprint-engine.mjs - src/fingerprint-engine.mjs - Dubias by xqy2006 and Ikaleio (MIT), github.com/Ikaleio/dubias at 567fb2b, bundled with scripts/fingerprint/entry.ts; do not edit
import { createRequire } from "node:module";
var __create = Object.create;
var __getProtoOf = Object.getPrototypeOf;
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
function __accessProp(key) {
  return this[key];
}
var __toESMCache_node;
var __toESMCache_esm;
var __toESM = (mod, isNodeMode, target) => {
  var canCache = mod != null && typeof mod === "object";
  if (canCache) {
    var cache = isNodeMode ? __toESMCache_node ??= new WeakMap : __toESMCache_esm ??= new WeakMap;
    var cached = cache.get(mod);
    if (cached)
      return cached;
  }
  target = mod != null ? __create(__getProtoOf(mod)) : {};
  const to = isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", { value: mod, enumerable: true }) : target;
  if (mod && typeof mod === "object" || typeof mod === "function") {
    for (let key of __getOwnPropNames(mod))
      if (!__hasOwnProp.call(to, key))
        __defProp(to, key, {
          get: __accessProp.bind(mod, key),
          enumerable: true
        });
  }
  if (canCache)
    cache.set(mod, to);
  return to;
};
var __commonJS = (cb, mod) => () => (mod || cb((mod = { exports: {} }).exports, mod), mod.exports);
var __require = /* @__PURE__ */ createRequire(import.meta.url);

// node_modules/.bun/opentype.js@1.3.4/node_modules/opentype.js/dist/opentype.js
var require_opentype = __commonJS(function(exports, module) {
  (function(global, factory) {
    typeof exports === "object" && typeof module !== "undefined" ? factory(exports) : typeof define === "function" && define.amd ? define(["exports"], factory) : (global = global || self, factory(global.opentype = {}));
  })(exports, function(exports2) {
    /*! https://mths.be/codepointat v0.2.0 by @mathias */
    if (!String.prototype.codePointAt) {
      (function() {
        var defineProperty = function() {
          try {
            var object = {};
            var $defineProperty = Object.defineProperty;
            var result = $defineProperty(object, object, object) && $defineProperty;
          } catch (error) {}
          return result;
        }();
        var codePointAt = function(position) {
          if (this == null) {
            throw TypeError();
          }
          var string = String(this);
          var size = string.length;
          var index = position ? Number(position) : 0;
          if (index != index) {
            index = 0;
          }
          if (index < 0 || index >= size) {
            return;
          }
          var first = string.charCodeAt(index);
          var second;
          if (first >= 55296 && first <= 56319 && size > index + 1) {
            second = string.charCodeAt(index + 1);
            if (second >= 56320 && second <= 57343) {
              return (first - 55296) * 1024 + second - 56320 + 65536;
            }
          }
          return first;
        };
        if (defineProperty) {
          defineProperty(String.prototype, "codePointAt", {
            value: codePointAt,
            configurable: true,
            writable: true
          });
        } else {
          String.prototype.codePointAt = codePointAt;
        }
      })();
    }
    var TINF_OK = 0;
    var TINF_DATA_ERROR = -3;
    function Tree() {
      this.table = new Uint16Array(16);
      this.trans = new Uint16Array(288);
    }
    function Data(source, dest) {
      this.source = source;
      this.sourceIndex = 0;
      this.tag = 0;
      this.bitcount = 0;
      this.dest = dest;
      this.destLen = 0;
      this.ltree = new Tree;
      this.dtree = new Tree;
    }
    var sltree = new Tree;
    var sdtree = new Tree;
    var length_bits = new Uint8Array(30);
    var length_base = new Uint16Array(30);
    var dist_bits = new Uint8Array(30);
    var dist_base = new Uint16Array(30);
    var clcidx = new Uint8Array([
      16,
      17,
      18,
      0,
      8,
      7,
      9,
      6,
      10,
      5,
      11,
      4,
      12,
      3,
      13,
      2,
      14,
      1,
      15
    ]);
    var code_tree = new Tree;
    var lengths = new Uint8Array(288 + 32);
    function tinf_build_bits_base(bits, base, delta, first) {
      var i, sum;
      for (i = 0;i < delta; ++i) {
        bits[i] = 0;
      }
      for (i = 0;i < 30 - delta; ++i) {
        bits[i + delta] = i / delta | 0;
      }
      for (sum = first, i = 0;i < 30; ++i) {
        base[i] = sum;
        sum += 1 << bits[i];
      }
    }
    function tinf_build_fixed_trees(lt, dt) {
      var i;
      for (i = 0;i < 7; ++i) {
        lt.table[i] = 0;
      }
      lt.table[7] = 24;
      lt.table[8] = 152;
      lt.table[9] = 112;
      for (i = 0;i < 24; ++i) {
        lt.trans[i] = 256 + i;
      }
      for (i = 0;i < 144; ++i) {
        lt.trans[24 + i] = i;
      }
      for (i = 0;i < 8; ++i) {
        lt.trans[24 + 144 + i] = 280 + i;
      }
      for (i = 0;i < 112; ++i) {
        lt.trans[24 + 144 + 8 + i] = 144 + i;
      }
      for (i = 0;i < 5; ++i) {
        dt.table[i] = 0;
      }
      dt.table[5] = 32;
      for (i = 0;i < 32; ++i) {
        dt.trans[i] = i;
      }
    }
    var offs = new Uint16Array(16);
    function tinf_build_tree(t, lengths, off, num) {
      var i, sum;
      for (i = 0;i < 16; ++i) {
        t.table[i] = 0;
      }
      for (i = 0;i < num; ++i) {
        t.table[lengths[off + i]]++;
      }
      t.table[0] = 0;
      for (sum = 0, i = 0;i < 16; ++i) {
        offs[i] = sum;
        sum += t.table[i];
      }
      for (i = 0;i < num; ++i) {
        if (lengths[off + i]) {
          t.trans[offs[lengths[off + i]]++] = i;
        }
      }
    }
    function tinf_getbit(d) {
      if (!d.bitcount--) {
        d.tag = d.source[d.sourceIndex++];
        d.bitcount = 7;
      }
      var bit = d.tag & 1;
      d.tag >>>= 1;
      return bit;
    }
    function tinf_read_bits(d, num, base) {
      if (!num) {
        return base;
      }
      while (d.bitcount < 24) {
        d.tag |= d.source[d.sourceIndex++] << d.bitcount;
        d.bitcount += 8;
      }
      var val = d.tag & 65535 >>> 16 - num;
      d.tag >>>= num;
      d.bitcount -= num;
      return val + base;
    }
    function tinf_decode_symbol(d, t) {
      while (d.bitcount < 24) {
        d.tag |= d.source[d.sourceIndex++] << d.bitcount;
        d.bitcount += 8;
      }
      var sum = 0, cur = 0, len = 0;
      var tag = d.tag;
      do {
        cur = 2 * cur + (tag & 1);
        tag >>>= 1;
        ++len;
        sum += t.table[len];
        cur -= t.table[len];
      } while (cur >= 0);
      d.tag = tag;
      d.bitcount -= len;
      return t.trans[sum + cur];
    }
    function tinf_decode_trees(d, lt, dt) {
      var hlit, hdist, hclen;
      var i, num, length;
      hlit = tinf_read_bits(d, 5, 257);
      hdist = tinf_read_bits(d, 5, 1);
      hclen = tinf_read_bits(d, 4, 4);
      for (i = 0;i < 19; ++i) {
        lengths[i] = 0;
      }
      for (i = 0;i < hclen; ++i) {
        var clen = tinf_read_bits(d, 3, 0);
        lengths[clcidx[i]] = clen;
      }
      tinf_build_tree(code_tree, lengths, 0, 19);
      for (num = 0;num < hlit + hdist; ) {
        var sym = tinf_decode_symbol(d, code_tree);
        switch (sym) {
          case 16:
            var prev = lengths[num - 1];
            for (length = tinf_read_bits(d, 2, 3);length; --length) {
              lengths[num++] = prev;
            }
            break;
          case 17:
            for (length = tinf_read_bits(d, 3, 3);length; --length) {
              lengths[num++] = 0;
            }
            break;
          case 18:
            for (length = tinf_read_bits(d, 7, 11);length; --length) {
              lengths[num++] = 0;
            }
            break;
          default:
            lengths[num++] = sym;
            break;
        }
      }
      tinf_build_tree(lt, lengths, 0, hlit);
      tinf_build_tree(dt, lengths, hlit, hdist);
    }
    function tinf_inflate_block_data(d, lt, dt) {
      while (true) {
        var sym = tinf_decode_symbol(d, lt);
        if (sym === 256) {
          return TINF_OK;
        }
        if (sym < 256) {
          d.dest[d.destLen++] = sym;
        } else {
          var length, dist, offs;
          var i;
          sym -= 257;
          length = tinf_read_bits(d, length_bits[sym], length_base[sym]);
          dist = tinf_decode_symbol(d, dt);
          offs = d.destLen - tinf_read_bits(d, dist_bits[dist], dist_base[dist]);
          for (i = offs;i < offs + length; ++i) {
            d.dest[d.destLen++] = d.dest[i];
          }
        }
      }
    }
    function tinf_inflate_uncompressed_block(d) {
      var length, invlength;
      var i;
      while (d.bitcount > 8) {
        d.sourceIndex--;
        d.bitcount -= 8;
      }
      length = d.source[d.sourceIndex + 1];
      length = 256 * length + d.source[d.sourceIndex];
      invlength = d.source[d.sourceIndex + 3];
      invlength = 256 * invlength + d.source[d.sourceIndex + 2];
      if (length !== (~invlength & 65535)) {
        return TINF_DATA_ERROR;
      }
      d.sourceIndex += 4;
      for (i = length;i; --i) {
        d.dest[d.destLen++] = d.source[d.sourceIndex++];
      }
      d.bitcount = 0;
      return TINF_OK;
    }
    function tinf_uncompress(source, dest) {
      var d = new Data(source, dest);
      var bfinal, btype, res;
      do {
        bfinal = tinf_getbit(d);
        btype = tinf_read_bits(d, 2, 0);
        switch (btype) {
          case 0:
            res = tinf_inflate_uncompressed_block(d);
            break;
          case 1:
            res = tinf_inflate_block_data(d, sltree, sdtree);
            break;
          case 2:
            tinf_decode_trees(d, d.ltree, d.dtree);
            res = tinf_inflate_block_data(d, d.ltree, d.dtree);
            break;
          default:
            res = TINF_DATA_ERROR;
        }
        if (res !== TINF_OK) {
          throw new Error("Data error");
        }
      } while (!bfinal);
      if (d.destLen < d.dest.length) {
        if (typeof d.dest.slice === "function") {
          return d.dest.slice(0, d.destLen);
        } else {
          return d.dest.subarray(0, d.destLen);
        }
      }
      return d.dest;
    }
    tinf_build_fixed_trees(sltree, sdtree);
    tinf_build_bits_base(length_bits, length_base, 4, 3);
    tinf_build_bits_base(dist_bits, dist_base, 2, 1);
    length_bits[28] = 0;
    length_base[28] = 258;
    var tinyInflate = tinf_uncompress;
    function derive(v0, v1, v2, v3, t) {
      return Math.pow(1 - t, 3) * v0 + 3 * Math.pow(1 - t, 2) * t * v1 + 3 * (1 - t) * Math.pow(t, 2) * v2 + Math.pow(t, 3) * v3;
    }
    function BoundingBox() {
      this.x1 = Number.NaN;
      this.y1 = Number.NaN;
      this.x2 = Number.NaN;
      this.y2 = Number.NaN;
    }
    BoundingBox.prototype.isEmpty = function() {
      return isNaN(this.x1) || isNaN(this.y1) || isNaN(this.x2) || isNaN(this.y2);
    };
    BoundingBox.prototype.addPoint = function(x, y) {
      if (typeof x === "number") {
        if (isNaN(this.x1) || isNaN(this.x2)) {
          this.x1 = x;
          this.x2 = x;
        }
        if (x < this.x1) {
          this.x1 = x;
        }
        if (x > this.x2) {
          this.x2 = x;
        }
      }
      if (typeof y === "number") {
        if (isNaN(this.y1) || isNaN(this.y2)) {
          this.y1 = y;
          this.y2 = y;
        }
        if (y < this.y1) {
          this.y1 = y;
        }
        if (y > this.y2) {
          this.y2 = y;
        }
      }
    };
    BoundingBox.prototype.addX = function(x) {
      this.addPoint(x, null);
    };
    BoundingBox.prototype.addY = function(y) {
      this.addPoint(null, y);
    };
    BoundingBox.prototype.addBezier = function(x0, y0, x1, y1, x2, y2, x, y) {
      var p0 = [x0, y0];
      var p1 = [x1, y1];
      var p2 = [x2, y2];
      var p3 = [x, y];
      this.addPoint(x0, y0);
      this.addPoint(x, y);
      for (var i = 0;i <= 1; i++) {
        var b = 6 * p0[i] - 12 * p1[i] + 6 * p2[i];
        var a = -3 * p0[i] + 9 * p1[i] - 9 * p2[i] + 3 * p3[i];
        var c = 3 * p1[i] - 3 * p0[i];
        if (a === 0) {
          if (b === 0) {
            continue;
          }
          var t = -c / b;
          if (0 < t && t < 1) {
            if (i === 0) {
              this.addX(derive(p0[i], p1[i], p2[i], p3[i], t));
            }
            if (i === 1) {
              this.addY(derive(p0[i], p1[i], p2[i], p3[i], t));
            }
          }
          continue;
        }
        var b2ac = Math.pow(b, 2) - 4 * c * a;
        if (b2ac < 0) {
          continue;
        }
        var t1 = (-b + Math.sqrt(b2ac)) / (2 * a);
        if (0 < t1 && t1 < 1) {
          if (i === 0) {
            this.addX(derive(p0[i], p1[i], p2[i], p3[i], t1));
          }
          if (i === 1) {
            this.addY(derive(p0[i], p1[i], p2[i], p3[i], t1));
          }
        }
        var t2 = (-b - Math.sqrt(b2ac)) / (2 * a);
        if (0 < t2 && t2 < 1) {
          if (i === 0) {
            this.addX(derive(p0[i], p1[i], p2[i], p3[i], t2));
          }
          if (i === 1) {
            this.addY(derive(p0[i], p1[i], p2[i], p3[i], t2));
          }
        }
      }
    };
    BoundingBox.prototype.addQuad = function(x0, y0, x1, y1, x, y) {
      var cp1x = x0 + 2 / 3 * (x1 - x0);
      var cp1y = y0 + 2 / 3 * (y1 - y0);
      var cp2x = cp1x + 1 / 3 * (x - x0);
      var cp2y = cp1y + 1 / 3 * (y - y0);
      this.addBezier(x0, y0, cp1x, cp1y, cp2x, cp2y, x, y);
    };
    function Path() {
      this.commands = [];
      this.fill = "black";
      this.stroke = null;
      this.strokeWidth = 1;
    }
    Path.prototype.moveTo = function(x, y) {
      this.commands.push({
        type: "M",
        x,
        y
      });
    };
    Path.prototype.lineTo = function(x, y) {
      this.commands.push({
        type: "L",
        x,
        y
      });
    };
    Path.prototype.curveTo = Path.prototype.bezierCurveTo = function(x1, y1, x2, y2, x, y) {
      this.commands.push({
        type: "C",
        x1,
        y1,
        x2,
        y2,
        x,
        y
      });
    };
    Path.prototype.quadTo = Path.prototype.quadraticCurveTo = function(x1, y1, x, y) {
      this.commands.push({
        type: "Q",
        x1,
        y1,
        x,
        y
      });
    };
    Path.prototype.close = Path.prototype.closePath = function() {
      this.commands.push({
        type: "Z"
      });
    };
    Path.prototype.extend = function(pathOrCommands) {
      if (pathOrCommands.commands) {
        pathOrCommands = pathOrCommands.commands;
      } else if (pathOrCommands instanceof BoundingBox) {
        var box = pathOrCommands;
        this.moveTo(box.x1, box.y1);
        this.lineTo(box.x2, box.y1);
        this.lineTo(box.x2, box.y2);
        this.lineTo(box.x1, box.y2);
        this.close();
        return;
      }
      Array.prototype.push.apply(this.commands, pathOrCommands);
    };
    Path.prototype.getBoundingBox = function() {
      var box = new BoundingBox;
      var startX = 0;
      var startY = 0;
      var prevX = 0;
      var prevY = 0;
      for (var i = 0;i < this.commands.length; i++) {
        var cmd = this.commands[i];
        switch (cmd.type) {
          case "M":
            box.addPoint(cmd.x, cmd.y);
            startX = prevX = cmd.x;
            startY = prevY = cmd.y;
            break;
          case "L":
            box.addPoint(cmd.x, cmd.y);
            prevX = cmd.x;
            prevY = cmd.y;
            break;
          case "Q":
            box.addQuad(prevX, prevY, cmd.x1, cmd.y1, cmd.x, cmd.y);
            prevX = cmd.x;
            prevY = cmd.y;
            break;
          case "C":
            box.addBezier(prevX, prevY, cmd.x1, cmd.y1, cmd.x2, cmd.y2, cmd.x, cmd.y);
            prevX = cmd.x;
            prevY = cmd.y;
            break;
          case "Z":
            prevX = startX;
            prevY = startY;
            break;
          default:
            throw new Error("Unexpected path command " + cmd.type);
        }
      }
      if (box.isEmpty()) {
        box.addPoint(0, 0);
      }
      return box;
    };
    Path.prototype.draw = function(ctx) {
      ctx.beginPath();
      for (var i = 0;i < this.commands.length; i += 1) {
        var cmd = this.commands[i];
        if (cmd.type === "M") {
          ctx.moveTo(cmd.x, cmd.y);
        } else if (cmd.type === "L") {
          ctx.lineTo(cmd.x, cmd.y);
        } else if (cmd.type === "C") {
          ctx.bezierCurveTo(cmd.x1, cmd.y1, cmd.x2, cmd.y2, cmd.x, cmd.y);
        } else if (cmd.type === "Q") {
          ctx.quadraticCurveTo(cmd.x1, cmd.y1, cmd.x, cmd.y);
        } else if (cmd.type === "Z") {
          ctx.closePath();
        }
      }
      if (this.fill) {
        ctx.fillStyle = this.fill;
        ctx.fill();
      }
      if (this.stroke) {
        ctx.strokeStyle = this.stroke;
        ctx.lineWidth = this.strokeWidth;
        ctx.stroke();
      }
    };
    Path.prototype.toPathData = function(decimalPlaces) {
      decimalPlaces = decimalPlaces !== undefined ? decimalPlaces : 2;
      function floatToString(v) {
        if (Math.round(v) === v) {
          return "" + Math.round(v);
        } else {
          return v.toFixed(decimalPlaces);
        }
      }
      function packValues() {
        var arguments$1 = arguments;
        var s = "";
        for (var i = 0;i < arguments.length; i += 1) {
          var v = arguments$1[i];
          if (v >= 0 && i > 0) {
            s += " ";
          }
          s += floatToString(v);
        }
        return s;
      }
      var d = "";
      for (var i = 0;i < this.commands.length; i += 1) {
        var cmd = this.commands[i];
        if (cmd.type === "M") {
          d += "M" + packValues(cmd.x, cmd.y);
        } else if (cmd.type === "L") {
          d += "L" + packValues(cmd.x, cmd.y);
        } else if (cmd.type === "C") {
          d += "C" + packValues(cmd.x1, cmd.y1, cmd.x2, cmd.y2, cmd.x, cmd.y);
        } else if (cmd.type === "Q") {
          d += "Q" + packValues(cmd.x1, cmd.y1, cmd.x, cmd.y);
        } else if (cmd.type === "Z") {
          d += "Z";
        }
      }
      return d;
    };
    Path.prototype.toSVG = function(decimalPlaces) {
      var svg = '<path d="';
      svg += this.toPathData(decimalPlaces);
      svg += '"';
      if (this.fill && this.fill !== "black") {
        if (this.fill === null) {
          svg += ' fill="none"';
        } else {
          svg += ' fill="' + this.fill + '"';
        }
      }
      if (this.stroke) {
        svg += ' stroke="' + this.stroke + '" stroke-width="' + this.strokeWidth + '"';
      }
      svg += "/>";
      return svg;
    };
    Path.prototype.toDOMElement = function(decimalPlaces) {
      var temporaryPath = this.toPathData(decimalPlaces);
      var newPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
      newPath.setAttribute("d", temporaryPath);
      return newPath;
    };
    function fail(message) {
      throw new Error(message);
    }
    function argument(predicate, message) {
      if (!predicate) {
        fail(message);
      }
    }
    var check = { fail, argument, assert: argument };
    var LIMIT16 = 32768;
    var LIMIT32 = 2147483648;
    var decode = {};
    var encode = {};
    var sizeOf = {};
    function constant(v) {
      return function() {
        return v;
      };
    }
    encode.BYTE = function(v) {
      check.argument(v >= 0 && v <= 255, "Byte value should be between 0 and 255.");
      return [v];
    };
    sizeOf.BYTE = constant(1);
    encode.CHAR = function(v) {
      return [v.charCodeAt(0)];
    };
    sizeOf.CHAR = constant(1);
    encode.CHARARRAY = function(v) {
      if (typeof v === "undefined") {
        v = "";
        console.warn("Undefined CHARARRAY encountered and treated as an empty string. This is probably caused by a missing glyph name.");
      }
      var b = [];
      for (var i = 0;i < v.length; i += 1) {
        b[i] = v.charCodeAt(i);
      }
      return b;
    };
    sizeOf.CHARARRAY = function(v) {
      if (typeof v === "undefined") {
        return 0;
      }
      return v.length;
    };
    encode.USHORT = function(v) {
      return [v >> 8 & 255, v & 255];
    };
    sizeOf.USHORT = constant(2);
    encode.SHORT = function(v) {
      if (v >= LIMIT16) {
        v = -(2 * LIMIT16 - v);
      }
      return [v >> 8 & 255, v & 255];
    };
    sizeOf.SHORT = constant(2);
    encode.UINT24 = function(v) {
      return [v >> 16 & 255, v >> 8 & 255, v & 255];
    };
    sizeOf.UINT24 = constant(3);
    encode.ULONG = function(v) {
      return [v >> 24 & 255, v >> 16 & 255, v >> 8 & 255, v & 255];
    };
    sizeOf.ULONG = constant(4);
    encode.LONG = function(v) {
      if (v >= LIMIT32) {
        v = -(2 * LIMIT32 - v);
      }
      return [v >> 24 & 255, v >> 16 & 255, v >> 8 & 255, v & 255];
    };
    sizeOf.LONG = constant(4);
    encode.FIXED = encode.ULONG;
    sizeOf.FIXED = sizeOf.ULONG;
    encode.FWORD = encode.SHORT;
    sizeOf.FWORD = sizeOf.SHORT;
    encode.UFWORD = encode.USHORT;
    sizeOf.UFWORD = sizeOf.USHORT;
    encode.LONGDATETIME = function(v) {
      return [0, 0, 0, 0, v >> 24 & 255, v >> 16 & 255, v >> 8 & 255, v & 255];
    };
    sizeOf.LONGDATETIME = constant(8);
    encode.TAG = function(v) {
      check.argument(v.length === 4, "Tag should be exactly 4 ASCII characters.");
      return [
        v.charCodeAt(0),
        v.charCodeAt(1),
        v.charCodeAt(2),
        v.charCodeAt(3)
      ];
    };
    sizeOf.TAG = constant(4);
    encode.Card8 = encode.BYTE;
    sizeOf.Card8 = sizeOf.BYTE;
    encode.Card16 = encode.USHORT;
    sizeOf.Card16 = sizeOf.USHORT;
    encode.OffSize = encode.BYTE;
    sizeOf.OffSize = sizeOf.BYTE;
    encode.SID = encode.USHORT;
    sizeOf.SID = sizeOf.USHORT;
    encode.NUMBER = function(v) {
      if (v >= -107 && v <= 107) {
        return [v + 139];
      } else if (v >= 108 && v <= 1131) {
        v = v - 108;
        return [(v >> 8) + 247, v & 255];
      } else if (v >= -1131 && v <= -108) {
        v = -v - 108;
        return [(v >> 8) + 251, v & 255];
      } else if (v >= -32768 && v <= 32767) {
        return encode.NUMBER16(v);
      } else {
        return encode.NUMBER32(v);
      }
    };
    sizeOf.NUMBER = function(v) {
      return encode.NUMBER(v).length;
    };
    encode.NUMBER16 = function(v) {
      return [28, v >> 8 & 255, v & 255];
    };
    sizeOf.NUMBER16 = constant(3);
    encode.NUMBER32 = function(v) {
      return [29, v >> 24 & 255, v >> 16 & 255, v >> 8 & 255, v & 255];
    };
    sizeOf.NUMBER32 = constant(5);
    encode.REAL = function(v) {
      var value = v.toString();
      var m = /\.(\d*?)(?:9{5,20}|0{5,20})\d{0,2}(?:e(.+)|$)/.exec(value);
      if (m) {
        var epsilon = parseFloat("1e" + ((m[2] ? +m[2] : 0) + m[1].length));
        value = (Math.round(v * epsilon) / epsilon).toString();
      }
      var nibbles = "";
      for (var i = 0, ii = value.length;i < ii; i += 1) {
        var c = value[i];
        if (c === "e") {
          nibbles += value[++i] === "-" ? "c" : "b";
        } else if (c === ".") {
          nibbles += "a";
        } else if (c === "-") {
          nibbles += "e";
        } else {
          nibbles += c;
        }
      }
      nibbles += nibbles.length & 1 ? "f" : "ff";
      var out = [30];
      for (var i$1 = 0, ii$1 = nibbles.length;i$1 < ii$1; i$1 += 2) {
        out.push(parseInt(nibbles.substr(i$1, 2), 16));
      }
      return out;
    };
    sizeOf.REAL = function(v) {
      return encode.REAL(v).length;
    };
    encode.NAME = encode.CHARARRAY;
    sizeOf.NAME = sizeOf.CHARARRAY;
    encode.STRING = encode.CHARARRAY;
    sizeOf.STRING = sizeOf.CHARARRAY;
    decode.UTF8 = function(data, offset, numBytes) {
      var codePoints = [];
      var numChars = numBytes;
      for (var j = 0;j < numChars; j++, offset += 1) {
        codePoints[j] = data.getUint8(offset);
      }
      return String.fromCharCode.apply(null, codePoints);
    };
    decode.UTF16 = function(data, offset, numBytes) {
      var codePoints = [];
      var numChars = numBytes / 2;
      for (var j = 0;j < numChars; j++, offset += 2) {
        codePoints[j] = data.getUint16(offset);
      }
      return String.fromCharCode.apply(null, codePoints);
    };
    encode.UTF16 = function(v) {
      var b = [];
      for (var i = 0;i < v.length; i += 1) {
        var codepoint = v.charCodeAt(i);
        b[b.length] = codepoint >> 8 & 255;
        b[b.length] = codepoint & 255;
      }
      return b;
    };
    sizeOf.UTF16 = function(v) {
      return v.length * 2;
    };
    var eightBitMacEncodings = {
      "x-mac-croatian": "ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®Š™´¨≠ŽØ∞±≤≥∆µ∂∑∏š∫ªºΩžø" + "¿¡¬√ƒ≈Ć«Č… ÀÃÕŒœĐ—“”‘’÷◊©⁄€‹›Æ»–·‚„‰ÂćÁčÈÍÎÏÌÓÔđÒÚÛÙıˆ˜¯πË˚¸Êæˇ",
      "x-mac-cyrillic": "АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ†°Ґ£§•¶І®©™Ђђ≠Ѓѓ∞±≤≥іµґЈЄєЇїЉљЊњ" + "јЅ¬√ƒ≈∆«»… ЋћЌќѕ–—“”‘’÷„ЎўЏџ№Ёёяабвгдежзийклмнопрстуфхцчшщъыьэю",
      "x-mac-gaelic": "ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØḂ±≤≥ḃĊċḊḋḞḟĠġṀæø" + "ṁṖṗɼƒſṠ«»… ÀÃÕŒœ–—“”‘’ṡẛÿŸṪ€‹›Ŷŷṫ·Ỳỳ⁊ÂÊÁËÈÍÎÏÌÓÔ♣ÒÚÛÙıÝýŴŵẄẅẀẁẂẃ",
      "x-mac-greek": "Ä¹²É³ÖÜ΅àâä΄¨çéèêë£™îï•½‰ôö¦€ùûü†ΓΔΘΛΞΠß®©ΣΪ§≠°·Α±≤≥¥ΒΕΖΗΙΚΜΦΫΨΩ" + "άΝ¬ΟΡ≈Τ«»… ΥΧΆΈœ–―“”‘’÷ΉΊΌΎέήίόΏύαβψδεφγηιξκλμνοπώρστθωςχυζϊϋΐΰ­",
      "x-mac-icelandic": "ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûüÝ°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø" + "¿¡¬√ƒ≈∆«»… ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€ÐðÞþý·‚„‰ÂÊÁËÈÍÎÏÌÓÔÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ",
      "x-mac-inuit": "ᐃᐄᐅᐆᐊᐋᐱᐲᐳᐴᐸᐹᑉᑎᑏᑐᑑᑕᑖᑦᑭᑮᑯᑰᑲᑳᒃᒋᒌᒍᒎᒐᒑ°ᒡᒥᒦ•¶ᒧ®©™ᒨᒪᒫᒻᓂᓃᓄᓅᓇᓈᓐᓯᓰᓱᓲᓴᓵᔅᓕᓖᓗ" + "ᓘᓚᓛᓪᔨᔩᔪᔫᔭ… ᔮᔾᕕᕖᕗ–—“”‘’ᕘᕙᕚᕝᕆᕇᕈᕉᕋᕌᕐᕿᖀᖁᖂᖃᖄᖅᖏᖐᖑᖒᖓᖔᖕᙱᙲᙳᙴᙵᙶᖖᖠᖡᖢᖣᖤᖥᖦᕼŁł",
      "x-mac-ce": "ÄĀāÉĄÖÜáąČäčĆćéŹźĎíďĒēĖóėôöõúĚěü†°Ę£§•¶ß®©™ę¨≠ģĮįĪ≤≥īĶ∂∑łĻļĽľĹĺŅ" + "ņŃ¬√ńŇ∆«»… ňŐÕőŌ–—“”‘’÷◊ōŔŕŘ‹›řŖŗŠ‚„šŚśÁŤťÍŽžŪÓÔūŮÚůŰűŲųÝýķŻŁżĢˇ",
      macintosh: "ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø" + "¿¡¬√ƒ≈∆«»… ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ",
      "x-mac-romanian": "ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ĂȘ∞±≤≥¥µ∂∑∏π∫ªºΩăș" + "¿¡¬√ƒ≈∆«»… ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›Țț‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ",
      "x-mac-turkish": "ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø" + "¿¡¬√ƒ≈∆«»… ÀÃÕŒœ–—“”‘’÷◊ÿŸĞğİıŞş‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔÒÚÛÙˆ˜¯˘˙˚¸˝˛ˇ"
    };
    decode.MACSTRING = function(dataView, offset, dataLength, encoding) {
      var table = eightBitMacEncodings[encoding];
      if (table === undefined) {
        return;
      }
      var result = "";
      for (var i = 0;i < dataLength; i++) {
        var c = dataView.getUint8(offset + i);
        if (c <= 127) {
          result += String.fromCharCode(c);
        } else {
          result += table[c & 127];
        }
      }
      return result;
    };
    var macEncodingTableCache = typeof WeakMap === "function" && new WeakMap;
    var macEncodingCacheKeys;
    var getMacEncodingTable = function(encoding) {
      if (!macEncodingCacheKeys) {
        macEncodingCacheKeys = {};
        for (var e in eightBitMacEncodings) {
          macEncodingCacheKeys[e] = new String(e);
        }
      }
      var cacheKey = macEncodingCacheKeys[encoding];
      if (cacheKey === undefined) {
        return;
      }
      if (macEncodingTableCache) {
        var cachedTable = macEncodingTableCache.get(cacheKey);
        if (cachedTable !== undefined) {
          return cachedTable;
        }
      }
      var decodingTable = eightBitMacEncodings[encoding];
      if (decodingTable === undefined) {
        return;
      }
      var encodingTable = {};
      for (var i = 0;i < decodingTable.length; i++) {
        encodingTable[decodingTable.charCodeAt(i)] = i + 128;
      }
      if (macEncodingTableCache) {
        macEncodingTableCache.set(cacheKey, encodingTable);
      }
      return encodingTable;
    };
    encode.MACSTRING = function(str, encoding) {
      var table = getMacEncodingTable(encoding);
      if (table === undefined) {
        return;
      }
      var result = [];
      for (var i = 0;i < str.length; i++) {
        var c = str.charCodeAt(i);
        if (c >= 128) {
          c = table[c];
          if (c === undefined) {
            return;
          }
        }
        result[i] = c;
      }
      return result;
    };
    sizeOf.MACSTRING = function(str, encoding) {
      var b = encode.MACSTRING(str, encoding);
      if (b !== undefined) {
        return b.length;
      } else {
        return 0;
      }
    };
    function isByteEncodable(value) {
      return value >= -128 && value <= 127;
    }
    function encodeVarDeltaRunAsZeroes(deltas, pos, result) {
      var runLength = 0;
      var numDeltas = deltas.length;
      while (pos < numDeltas && runLength < 64 && deltas[pos] === 0) {
        ++pos;
        ++runLength;
      }
      result.push(128 | runLength - 1);
      return pos;
    }
    function encodeVarDeltaRunAsBytes(deltas, offset, result) {
      var runLength = 0;
      var numDeltas = deltas.length;
      var pos = offset;
      while (pos < numDeltas && runLength < 64) {
        var value = deltas[pos];
        if (!isByteEncodable(value)) {
          break;
        }
        if (value === 0 && pos + 1 < numDeltas && deltas[pos + 1] === 0) {
          break;
        }
        ++pos;
        ++runLength;
      }
      result.push(runLength - 1);
      for (var i = offset;i < pos; ++i) {
        result.push(deltas[i] + 256 & 255);
      }
      return pos;
    }
    function encodeVarDeltaRunAsWords(deltas, offset, result) {
      var runLength = 0;
      var numDeltas = deltas.length;
      var pos = offset;
      while (pos < numDeltas && runLength < 64) {
        var value = deltas[pos];
        if (value === 0) {
          break;
        }
        if (isByteEncodable(value) && pos + 1 < numDeltas && isByteEncodable(deltas[pos + 1])) {
          break;
        }
        ++pos;
        ++runLength;
      }
      result.push(64 | runLength - 1);
      for (var i = offset;i < pos; ++i) {
        var val = deltas[i];
        result.push(val + 65536 >> 8 & 255, val + 256 & 255);
      }
      return pos;
    }
    encode.VARDELTAS = function(deltas) {
      var pos = 0;
      var result = [];
      while (pos < deltas.length) {
        var value = deltas[pos];
        if (value === 0) {
          pos = encodeVarDeltaRunAsZeroes(deltas, pos, result);
        } else if (value >= -128 && value <= 127) {
          pos = encodeVarDeltaRunAsBytes(deltas, pos, result);
        } else {
          pos = encodeVarDeltaRunAsWords(deltas, pos, result);
        }
      }
      return result;
    };
    encode.INDEX = function(l) {
      var offset = 1;
      var offsets = [offset];
      var data = [];
      for (var i = 0;i < l.length; i += 1) {
        var v = encode.OBJECT(l[i]);
        Array.prototype.push.apply(data, v);
        offset += v.length;
        offsets.push(offset);
      }
      if (data.length === 0) {
        return [0, 0];
      }
      var encodedOffsets = [];
      var offSize = 1 + Math.floor(Math.log(offset) / Math.log(2)) / 8 | 0;
      var offsetEncoder = [undefined, encode.BYTE, encode.USHORT, encode.UINT24, encode.ULONG][offSize];
      for (var i$1 = 0;i$1 < offsets.length; i$1 += 1) {
        var encodedOffset = offsetEncoder(offsets[i$1]);
        Array.prototype.push.apply(encodedOffsets, encodedOffset);
      }
      return Array.prototype.concat(encode.Card16(l.length), encode.OffSize(offSize), encodedOffsets, data);
    };
    sizeOf.INDEX = function(v) {
      return encode.INDEX(v).length;
    };
    encode.DICT = function(m) {
      var d = [];
      var keys = Object.keys(m);
      var length = keys.length;
      for (var i = 0;i < length; i += 1) {
        var k = parseInt(keys[i], 0);
        var v = m[k];
        d = d.concat(encode.OPERAND(v.value, v.type));
        d = d.concat(encode.OPERATOR(k));
      }
      return d;
    };
    sizeOf.DICT = function(m) {
      return encode.DICT(m).length;
    };
    encode.OPERATOR = function(v) {
      if (v < 1200) {
        return [v];
      } else {
        return [12, v - 1200];
      }
    };
    encode.OPERAND = function(v, type) {
      var d = [];
      if (Array.isArray(type)) {
        for (var i = 0;i < type.length; i += 1) {
          check.argument(v.length === type.length, "Not enough arguments given for type" + type);
          d = d.concat(encode.OPERAND(v[i], type[i]));
        }
      } else {
        if (type === "SID") {
          d = d.concat(encode.NUMBER(v));
        } else if (type === "offset") {
          d = d.concat(encode.NUMBER32(v));
        } else if (type === "number") {
          d = d.concat(encode.NUMBER(v));
        } else if (type === "real") {
          d = d.concat(encode.REAL(v));
        } else {
          throw new Error("Unknown operand type " + type);
        }
      }
      return d;
    };
    encode.OP = encode.BYTE;
    sizeOf.OP = sizeOf.BYTE;
    var wmm = typeof WeakMap === "function" && new WeakMap;
    encode.CHARSTRING = function(ops) {
      if (wmm) {
        var cachedValue = wmm.get(ops);
        if (cachedValue !== undefined) {
          return cachedValue;
        }
      }
      var d = [];
      var length = ops.length;
      for (var i = 0;i < length; i += 1) {
        var op = ops[i];
        d = d.concat(encode[op.type](op.value));
      }
      if (wmm) {
        wmm.set(ops, d);
      }
      return d;
    };
    sizeOf.CHARSTRING = function(ops) {
      return encode.CHARSTRING(ops).length;
    };
    encode.OBJECT = function(v) {
      var encodingFunction = encode[v.type];
      check.argument(encodingFunction !== undefined, "No encoding function for type " + v.type);
      return encodingFunction(v.value);
    };
    sizeOf.OBJECT = function(v) {
      var sizeOfFunction = sizeOf[v.type];
      check.argument(sizeOfFunction !== undefined, "No sizeOf function for type " + v.type);
      return sizeOfFunction(v.value);
    };
    encode.TABLE = function(table) {
      var d = [];
      var length = table.fields.length;
      var subtables = [];
      var subtableOffsets = [];
      for (var i = 0;i < length; i += 1) {
        var field = table.fields[i];
        var encodingFunction = encode[field.type];
        check.argument(encodingFunction !== undefined, "No encoding function for field type " + field.type + " (" + field.name + ")");
        var value = table[field.name];
        if (value === undefined) {
          value = field.value;
        }
        var bytes = encodingFunction(value);
        if (field.type === "TABLE") {
          subtableOffsets.push(d.length);
          d = d.concat([0, 0]);
          subtables.push(bytes);
        } else {
          d = d.concat(bytes);
        }
      }
      for (var i$1 = 0;i$1 < subtables.length; i$1 += 1) {
        var o = subtableOffsets[i$1];
        var offset = d.length;
        check.argument(offset < 65536, "Table " + table.tableName + " too big.");
        d[o] = offset >> 8;
        d[o + 1] = offset & 255;
        d = d.concat(subtables[i$1]);
      }
      return d;
    };
    sizeOf.TABLE = function(table) {
      var numBytes = 0;
      var length = table.fields.length;
      for (var i = 0;i < length; i += 1) {
        var field = table.fields[i];
        var sizeOfFunction = sizeOf[field.type];
        check.argument(sizeOfFunction !== undefined, "No sizeOf function for field type " + field.type + " (" + field.name + ")");
        var value = table[field.name];
        if (value === undefined) {
          value = field.value;
        }
        numBytes += sizeOfFunction(value);
        if (field.type === "TABLE") {
          numBytes += 2;
        }
      }
      return numBytes;
    };
    encode.RECORD = encode.TABLE;
    sizeOf.RECORD = sizeOf.TABLE;
    encode.LITERAL = function(v) {
      return v;
    };
    sizeOf.LITERAL = function(v) {
      return v.length;
    };
    function Table(tableName, fields, options) {
      if (fields.length && (fields[0].name !== "coverageFormat" || fields[0].value === 1)) {
        for (var i = 0;i < fields.length; i += 1) {
          var field = fields[i];
          this[field.name] = field.value;
        }
      }
      this.tableName = tableName;
      this.fields = fields;
      if (options) {
        var optionKeys = Object.keys(options);
        for (var i$1 = 0;i$1 < optionKeys.length; i$1 += 1) {
          var k = optionKeys[i$1];
          var v = options[k];
          if (this[k] !== undefined) {
            this[k] = v;
          }
        }
      }
    }
    Table.prototype.encode = function() {
      return encode.TABLE(this);
    };
    Table.prototype.sizeOf = function() {
      return sizeOf.TABLE(this);
    };
    function ushortList(itemName, list, count) {
      if (count === undefined) {
        count = list.length;
      }
      var fields = new Array(list.length + 1);
      fields[0] = { name: itemName + "Count", type: "USHORT", value: count };
      for (var i = 0;i < list.length; i++) {
        fields[i + 1] = { name: itemName + i, type: "USHORT", value: list[i] };
      }
      return fields;
    }
    function tableList(itemName, records, itemCallback) {
      var count = records.length;
      var fields = new Array(count + 1);
      fields[0] = { name: itemName + "Count", type: "USHORT", value: count };
      for (var i = 0;i < count; i++) {
        fields[i + 1] = { name: itemName + i, type: "TABLE", value: itemCallback(records[i], i) };
      }
      return fields;
    }
    function recordList(itemName, records, itemCallback) {
      var count = records.length;
      var fields = [];
      fields[0] = { name: itemName + "Count", type: "USHORT", value: count };
      for (var i = 0;i < count; i++) {
        fields = fields.concat(itemCallback(records[i], i));
      }
      return fields;
    }
    function Coverage(coverageTable) {
      if (coverageTable.format === 1) {
        Table.call(this, "coverageTable", [{ name: "coverageFormat", type: "USHORT", value: 1 }].concat(ushortList("glyph", coverageTable.glyphs)));
      } else if (coverageTable.format === 2) {
        Table.call(this, "coverageTable", [{ name: "coverageFormat", type: "USHORT", value: 2 }].concat(recordList("rangeRecord", coverageTable.ranges, function(RangeRecord) {
          return [
            { name: "startGlyphID", type: "USHORT", value: RangeRecord.start },
            { name: "endGlyphID", type: "USHORT", value: RangeRecord.end },
            { name: "startCoverageIndex", type: "USHORT", value: RangeRecord.index }
          ];
        })));
      } else {
        check.assert(false, "Coverage format must be 1 or 2.");
      }
    }
    Coverage.prototype = Object.create(Table.prototype);
    Coverage.prototype.constructor = Coverage;
    function ScriptList(scriptListTable) {
      Table.call(this, "scriptListTable", recordList("scriptRecord", scriptListTable, function(scriptRecord, i) {
        var script = scriptRecord.script;
        var defaultLangSys = script.defaultLangSys;
        check.assert(!!defaultLangSys, "Unable to write GSUB: script " + scriptRecord.tag + " has no default language system.");
        return [
          { name: "scriptTag" + i, type: "TAG", value: scriptRecord.tag },
          { name: "script" + i, type: "TABLE", value: new Table("scriptTable", [
            { name: "defaultLangSys", type: "TABLE", value: new Table("defaultLangSys", [
              { name: "lookupOrder", type: "USHORT", value: 0 },
              { name: "reqFeatureIndex", type: "USHORT", value: defaultLangSys.reqFeatureIndex }
            ].concat(ushortList("featureIndex", defaultLangSys.featureIndexes))) }
          ].concat(recordList("langSys", script.langSysRecords, function(langSysRecord, i) {
            var langSys = langSysRecord.langSys;
            return [
              { name: "langSysTag" + i, type: "TAG", value: langSysRecord.tag },
              { name: "langSys" + i, type: "TABLE", value: new Table("langSys", [
                { name: "lookupOrder", type: "USHORT", value: 0 },
                { name: "reqFeatureIndex", type: "USHORT", value: langSys.reqFeatureIndex }
              ].concat(ushortList("featureIndex", langSys.featureIndexes))) }
            ];
          }))) }
        ];
      }));
    }
    ScriptList.prototype = Object.create(Table.prototype);
    ScriptList.prototype.constructor = ScriptList;
    function FeatureList(featureListTable) {
      Table.call(this, "featureListTable", recordList("featureRecord", featureListTable, function(featureRecord, i) {
        var feature = featureRecord.feature;
        return [
          { name: "featureTag" + i, type: "TAG", value: featureRecord.tag },
          { name: "feature" + i, type: "TABLE", value: new Table("featureTable", [
            { name: "featureParams", type: "USHORT", value: feature.featureParams }
          ].concat(ushortList("lookupListIndex", feature.lookupListIndexes))) }
        ];
      }));
    }
    FeatureList.prototype = Object.create(Table.prototype);
    FeatureList.prototype.constructor = FeatureList;
    function LookupList(lookupListTable, subtableMakers) {
      Table.call(this, "lookupListTable", tableList("lookup", lookupListTable, function(lookupTable) {
        var subtableCallback = subtableMakers[lookupTable.lookupType];
        check.assert(!!subtableCallback, "Unable to write GSUB lookup type " + lookupTable.lookupType + " tables.");
        return new Table("lookupTable", [
          { name: "lookupType", type: "USHORT", value: lookupTable.lookupType },
          { name: "lookupFlag", type: "USHORT", value: lookupTable.lookupFlag }
        ].concat(tableList("subtable", lookupTable.subtables, subtableCallback)));
      }));
    }
    LookupList.prototype = Object.create(Table.prototype);
    LookupList.prototype.constructor = LookupList;
    var table = {
      Table,
      Record: Table,
      Coverage,
      ScriptList,
      FeatureList,
      LookupList,
      ushortList,
      tableList,
      recordList
    };
    function getByte(dataView, offset) {
      return dataView.getUint8(offset);
    }
    function getUShort(dataView, offset) {
      return dataView.getUint16(offset, false);
    }
    function getShort(dataView, offset) {
      return dataView.getInt16(offset, false);
    }
    function getULong(dataView, offset) {
      return dataView.getUint32(offset, false);
    }
    function getFixed(dataView, offset) {
      var decimal = dataView.getInt16(offset, false);
      var fraction = dataView.getUint16(offset + 2, false);
      return decimal + fraction / 65535;
    }
    function getTag(dataView, offset) {
      var tag = "";
      for (var i = offset;i < offset + 4; i += 1) {
        tag += String.fromCharCode(dataView.getInt8(i));
      }
      return tag;
    }
    function getOffset(dataView, offset, offSize) {
      var v = 0;
      for (var i = 0;i < offSize; i += 1) {
        v <<= 8;
        v += dataView.getUint8(offset + i);
      }
      return v;
    }
    function getBytes(dataView, startOffset, endOffset) {
      var bytes = [];
      for (var i = startOffset;i < endOffset; i += 1) {
        bytes.push(dataView.getUint8(i));
      }
      return bytes;
    }
    function bytesToString(bytes) {
      var s = "";
      for (var i = 0;i < bytes.length; i += 1) {
        s += String.fromCharCode(bytes[i]);
      }
      return s;
    }
    var typeOffsets = {
      byte: 1,
      uShort: 2,
      short: 2,
      uLong: 4,
      fixed: 4,
      longDateTime: 8,
      tag: 4
    };
    function Parser(data, offset) {
      this.data = data;
      this.offset = offset;
      this.relativeOffset = 0;
    }
    Parser.prototype.parseByte = function() {
      var v = this.data.getUint8(this.offset + this.relativeOffset);
      this.relativeOffset += 1;
      return v;
    };
    Parser.prototype.parseChar = function() {
      var v = this.data.getInt8(this.offset + this.relativeOffset);
      this.relativeOffset += 1;
      return v;
    };
    Parser.prototype.parseCard8 = Parser.prototype.parseByte;
    Parser.prototype.parseUShort = function() {
      var v = this.data.getUint16(this.offset + this.relativeOffset);
      this.relativeOffset += 2;
      return v;
    };
    Parser.prototype.parseCard16 = Parser.prototype.parseUShort;
    Parser.prototype.parseSID = Parser.prototype.parseUShort;
    Parser.prototype.parseOffset16 = Parser.prototype.parseUShort;
    Parser.prototype.parseShort = function() {
      var v = this.data.getInt16(this.offset + this.relativeOffset);
      this.relativeOffset += 2;
      return v;
    };
    Parser.prototype.parseF2Dot14 = function() {
      var v = this.data.getInt16(this.offset + this.relativeOffset) / 16384;
      this.relativeOffset += 2;
      return v;
    };
    Parser.prototype.parseULong = function() {
      var v = getULong(this.data, this.offset + this.relativeOffset);
      this.relativeOffset += 4;
      return v;
    };
    Parser.prototype.parseOffset32 = Parser.prototype.parseULong;
    Parser.prototype.parseFixed = function() {
      var v = getFixed(this.data, this.offset + this.relativeOffset);
      this.relativeOffset += 4;
      return v;
    };
    Parser.prototype.parseString = function(length) {
      var dataView = this.data;
      var offset = this.offset + this.relativeOffset;
      var string = "";
      this.relativeOffset += length;
      for (var i = 0;i < length; i++) {
        string += String.fromCharCode(dataView.getUint8(offset + i));
      }
      return string;
    };
    Parser.prototype.parseTag = function() {
      return this.parseString(4);
    };
    Parser.prototype.parseLongDateTime = function() {
      var v = getULong(this.data, this.offset + this.relativeOffset + 4);
      v -= 2082844800;
      this.relativeOffset += 8;
      return v;
    };
    Parser.prototype.parseVersion = function(minorBase) {
      var major = getUShort(this.data, this.offset + this.relativeOffset);
      var minor = getUShort(this.data, this.offset + this.relativeOffset + 2);
      this.relativeOffset += 4;
      if (minorBase === undefined) {
        minorBase = 4096;
      }
      return major + minor / minorBase / 10;
    };
    Parser.prototype.skip = function(type, amount) {
      if (amount === undefined) {
        amount = 1;
      }
      this.relativeOffset += typeOffsets[type] * amount;
    };
    Parser.prototype.parseULongList = function(count) {
      if (count === undefined) {
        count = this.parseULong();
      }
      var offsets = new Array(count);
      var dataView = this.data;
      var offset = this.offset + this.relativeOffset;
      for (var i = 0;i < count; i++) {
        offsets[i] = dataView.getUint32(offset);
        offset += 4;
      }
      this.relativeOffset += count * 4;
      return offsets;
    };
    Parser.prototype.parseOffset16List = Parser.prototype.parseUShortList = function(count) {
      if (count === undefined) {
        count = this.parseUShort();
      }
      var offsets = new Array(count);
      var dataView = this.data;
      var offset = this.offset + this.relativeOffset;
      for (var i = 0;i < count; i++) {
        offsets[i] = dataView.getUint16(offset);
        offset += 2;
      }
      this.relativeOffset += count * 2;
      return offsets;
    };
    Parser.prototype.parseShortList = function(count) {
      var list = new Array(count);
      var dataView = this.data;
      var offset = this.offset + this.relativeOffset;
      for (var i = 0;i < count; i++) {
        list[i] = dataView.getInt16(offset);
        offset += 2;
      }
      this.relativeOffset += count * 2;
      return list;
    };
    Parser.prototype.parseByteList = function(count) {
      var list = new Array(count);
      var dataView = this.data;
      var offset = this.offset + this.relativeOffset;
      for (var i = 0;i < count; i++) {
        list[i] = dataView.getUint8(offset++);
      }
      this.relativeOffset += count;
      return list;
    };
    Parser.prototype.parseList = function(count, itemCallback) {
      if (!itemCallback) {
        itemCallback = count;
        count = this.parseUShort();
      }
      var list = new Array(count);
      for (var i = 0;i < count; i++) {
        list[i] = itemCallback.call(this);
      }
      return list;
    };
    Parser.prototype.parseList32 = function(count, itemCallback) {
      if (!itemCallback) {
        itemCallback = count;
        count = this.parseULong();
      }
      var list = new Array(count);
      for (var i = 0;i < count; i++) {
        list[i] = itemCallback.call(this);
      }
      return list;
    };
    Parser.prototype.parseRecordList = function(count, recordDescription) {
      if (!recordDescription) {
        recordDescription = count;
        count = this.parseUShort();
      }
      var records = new Array(count);
      var fields = Object.keys(recordDescription);
      for (var i = 0;i < count; i++) {
        var rec = {};
        for (var j = 0;j < fields.length; j++) {
          var fieldName = fields[j];
          var fieldType = recordDescription[fieldName];
          rec[fieldName] = fieldType.call(this);
        }
        records[i] = rec;
      }
      return records;
    };
    Parser.prototype.parseRecordList32 = function(count, recordDescription) {
      if (!recordDescription) {
        recordDescription = count;
        count = this.parseULong();
      }
      var records = new Array(count);
      var fields = Object.keys(recordDescription);
      for (var i = 0;i < count; i++) {
        var rec = {};
        for (var j = 0;j < fields.length; j++) {
          var fieldName = fields[j];
          var fieldType = recordDescription[fieldName];
          rec[fieldName] = fieldType.call(this);
        }
        records[i] = rec;
      }
      return records;
    };
    Parser.prototype.parseStruct = function(description) {
      if (typeof description === "function") {
        return description.call(this);
      } else {
        var fields = Object.keys(description);
        var struct = {};
        for (var j = 0;j < fields.length; j++) {
          var fieldName = fields[j];
          var fieldType = description[fieldName];
          struct[fieldName] = fieldType.call(this);
        }
        return struct;
      }
    };
    Parser.prototype.parseValueRecord = function(valueFormat) {
      if (valueFormat === undefined) {
        valueFormat = this.parseUShort();
      }
      if (valueFormat === 0) {
        return;
      }
      var valueRecord = {};
      if (valueFormat & 1) {
        valueRecord.xPlacement = this.parseShort();
      }
      if (valueFormat & 2) {
        valueRecord.yPlacement = this.parseShort();
      }
      if (valueFormat & 4) {
        valueRecord.xAdvance = this.parseShort();
      }
      if (valueFormat & 8) {
        valueRecord.yAdvance = this.parseShort();
      }
      if (valueFormat & 16) {
        valueRecord.xPlaDevice = undefined;
        this.parseShort();
      }
      if (valueFormat & 32) {
        valueRecord.yPlaDevice = undefined;
        this.parseShort();
      }
      if (valueFormat & 64) {
        valueRecord.xAdvDevice = undefined;
        this.parseShort();
      }
      if (valueFormat & 128) {
        valueRecord.yAdvDevice = undefined;
        this.parseShort();
      }
      return valueRecord;
    };
    Parser.prototype.parseValueRecordList = function() {
      var valueFormat = this.parseUShort();
      var valueCount = this.parseUShort();
      var values = new Array(valueCount);
      for (var i = 0;i < valueCount; i++) {
        values[i] = this.parseValueRecord(valueFormat);
      }
      return values;
    };
    Parser.prototype.parsePointer = function(description) {
      var structOffset = this.parseOffset16();
      if (structOffset > 0) {
        return new Parser(this.data, this.offset + structOffset).parseStruct(description);
      }
      return;
    };
    Parser.prototype.parsePointer32 = function(description) {
      var structOffset = this.parseOffset32();
      if (structOffset > 0) {
        return new Parser(this.data, this.offset + structOffset).parseStruct(description);
      }
      return;
    };
    Parser.prototype.parseListOfLists = function(itemCallback) {
      var offsets = this.parseOffset16List();
      var count = offsets.length;
      var relativeOffset = this.relativeOffset;
      var list = new Array(count);
      for (var i = 0;i < count; i++) {
        var start = offsets[i];
        if (start === 0) {
          list[i] = undefined;
          continue;
        }
        this.relativeOffset = start;
        if (itemCallback) {
          var subOffsets = this.parseOffset16List();
          var subList = new Array(subOffsets.length);
          for (var j = 0;j < subOffsets.length; j++) {
            this.relativeOffset = start + subOffsets[j];
            subList[j] = itemCallback.call(this);
          }
          list[i] = subList;
        } else {
          list[i] = this.parseUShortList();
        }
      }
      this.relativeOffset = relativeOffset;
      return list;
    };
    Parser.prototype.parseCoverage = function() {
      var startOffset = this.offset + this.relativeOffset;
      var format = this.parseUShort();
      var count = this.parseUShort();
      if (format === 1) {
        return {
          format: 1,
          glyphs: this.parseUShortList(count)
        };
      } else if (format === 2) {
        var ranges = new Array(count);
        for (var i = 0;i < count; i++) {
          ranges[i] = {
            start: this.parseUShort(),
            end: this.parseUShort(),
            index: this.parseUShort()
          };
        }
        return {
          format: 2,
          ranges
        };
      }
      throw new Error("0x" + startOffset.toString(16) + ": Coverage format must be 1 or 2.");
    };
    Parser.prototype.parseClassDef = function() {
      var startOffset = this.offset + this.relativeOffset;
      var format = this.parseUShort();
      if (format === 1) {
        return {
          format: 1,
          startGlyph: this.parseUShort(),
          classes: this.parseUShortList()
        };
      } else if (format === 2) {
        return {
          format: 2,
          ranges: this.parseRecordList({
            start: Parser.uShort,
            end: Parser.uShort,
            classId: Parser.uShort
          })
        };
      }
      throw new Error("0x" + startOffset.toString(16) + ": ClassDef format must be 1 or 2.");
    };
    Parser.list = function(count, itemCallback) {
      return function() {
        return this.parseList(count, itemCallback);
      };
    };
    Parser.list32 = function(count, itemCallback) {
      return function() {
        return this.parseList32(count, itemCallback);
      };
    };
    Parser.recordList = function(count, recordDescription) {
      return function() {
        return this.parseRecordList(count, recordDescription);
      };
    };
    Parser.recordList32 = function(count, recordDescription) {
      return function() {
        return this.parseRecordList32(count, recordDescription);
      };
    };
    Parser.pointer = function(description) {
      return function() {
        return this.parsePointer(description);
      };
    };
    Parser.pointer32 = function(description) {
      return function() {
        return this.parsePointer32(description);
      };
    };
    Parser.tag = Parser.prototype.parseTag;
    Parser.byte = Parser.prototype.parseByte;
    Parser.uShort = Parser.offset16 = Parser.prototype.parseUShort;
    Parser.uShortList = Parser.prototype.parseUShortList;
    Parser.uLong = Parser.offset32 = Parser.prototype.parseULong;
    Parser.uLongList = Parser.prototype.parseULongList;
    Parser.struct = Parser.prototype.parseStruct;
    Parser.coverage = Parser.prototype.parseCoverage;
    Parser.classDef = Parser.prototype.parseClassDef;
    var langSysTable = {
      reserved: Parser.uShort,
      reqFeatureIndex: Parser.uShort,
      featureIndexes: Parser.uShortList
    };
    Parser.prototype.parseScriptList = function() {
      return this.parsePointer(Parser.recordList({
        tag: Parser.tag,
        script: Parser.pointer({
          defaultLangSys: Parser.pointer(langSysTable),
          langSysRecords: Parser.recordList({
            tag: Parser.tag,
            langSys: Parser.pointer(langSysTable)
          })
        })
      })) || [];
    };
    Parser.prototype.parseFeatureList = function() {
      return this.parsePointer(Parser.recordList({
        tag: Parser.tag,
        feature: Parser.pointer({
          featureParams: Parser.offset16,
          lookupListIndexes: Parser.uShortList
        })
      })) || [];
    };
    Parser.prototype.parseLookupList = function(lookupTableParsers) {
      return this.parsePointer(Parser.list(Parser.pointer(function() {
        var lookupType = this.parseUShort();
        check.argument(1 <= lookupType && lookupType <= 9, "GPOS/GSUB lookup type " + lookupType + " unknown.");
        var lookupFlag = this.parseUShort();
        var useMarkFilteringSet = lookupFlag & 16;
        return {
          lookupType,
          lookupFlag,
          subtables: this.parseList(Parser.pointer(lookupTableParsers[lookupType])),
          markFilteringSet: useMarkFilteringSet ? this.parseUShort() : undefined
        };
      }))) || [];
    };
    Parser.prototype.parseFeatureVariationsList = function() {
      return this.parsePointer32(function() {
        var majorVersion = this.parseUShort();
        var minorVersion = this.parseUShort();
        check.argument(majorVersion === 1 && minorVersion < 1, "GPOS/GSUB feature variations table unknown.");
        var featureVariations = this.parseRecordList32({
          conditionSetOffset: Parser.offset32,
          featureTableSubstitutionOffset: Parser.offset32
        });
        return featureVariations;
      }) || [];
    };
    var parse = {
      getByte,
      getCard8: getByte,
      getUShort,
      getCard16: getUShort,
      getShort,
      getULong,
      getFixed,
      getTag,
      getOffset,
      getBytes,
      bytesToString,
      Parser
    };
    function parseCmapTableFormat12(cmap, p) {
      p.parseUShort();
      cmap.length = p.parseULong();
      cmap.language = p.parseULong();
      var groupCount;
      cmap.groupCount = groupCount = p.parseULong();
      cmap.glyphIndexMap = {};
      for (var i = 0;i < groupCount; i += 1) {
        var startCharCode = p.parseULong();
        var endCharCode = p.parseULong();
        var startGlyphId = p.parseULong();
        for (var c = startCharCode;c <= endCharCode; c += 1) {
          cmap.glyphIndexMap[c] = startGlyphId;
          startGlyphId++;
        }
      }
    }
    function parseCmapTableFormat4(cmap, p, data, start, offset) {
      cmap.length = p.parseUShort();
      cmap.language = p.parseUShort();
      var segCount;
      cmap.segCount = segCount = p.parseUShort() >> 1;
      p.skip("uShort", 3);
      cmap.glyphIndexMap = {};
      var endCountParser = new parse.Parser(data, start + offset + 14);
      var startCountParser = new parse.Parser(data, start + offset + 16 + segCount * 2);
      var idDeltaParser = new parse.Parser(data, start + offset + 16 + segCount * 4);
      var idRangeOffsetParser = new parse.Parser(data, start + offset + 16 + segCount * 6);
      var glyphIndexOffset = start + offset + 16 + segCount * 8;
      for (var i = 0;i < segCount - 1; i += 1) {
        var glyphIndex = undefined;
        var endCount = endCountParser.parseUShort();
        var startCount = startCountParser.parseUShort();
        var idDelta = idDeltaParser.parseShort();
        var idRangeOffset = idRangeOffsetParser.parseUShort();
        for (var c = startCount;c <= endCount; c += 1) {
          if (idRangeOffset !== 0) {
            glyphIndexOffset = idRangeOffsetParser.offset + idRangeOffsetParser.relativeOffset - 2;
            glyphIndexOffset += idRangeOffset;
            glyphIndexOffset += (c - startCount) * 2;
            glyphIndex = parse.getUShort(data, glyphIndexOffset);
            if (glyphIndex !== 0) {
              glyphIndex = glyphIndex + idDelta & 65535;
            }
          } else {
            glyphIndex = c + idDelta & 65535;
          }
          cmap.glyphIndexMap[c] = glyphIndex;
        }
      }
    }
    function parseCmapTable(data, start) {
      var cmap = {};
      cmap.version = parse.getUShort(data, start);
      check.argument(cmap.version === 0, "cmap table version should be 0.");
      cmap.numTables = parse.getUShort(data, start + 2);
      var offset = -1;
      for (var i = cmap.numTables - 1;i >= 0; i -= 1) {
        var platformId = parse.getUShort(data, start + 4 + i * 8);
        var encodingId = parse.getUShort(data, start + 4 + i * 8 + 2);
        if (platformId === 3 && (encodingId === 0 || encodingId === 1 || encodingId === 10) || platformId === 0 && (encodingId === 0 || encodingId === 1 || encodingId === 2 || encodingId === 3 || encodingId === 4)) {
          offset = parse.getULong(data, start + 4 + i * 8 + 4);
          break;
        }
      }
      if (offset === -1) {
        throw new Error("No valid cmap sub-tables found.");
      }
      var p = new parse.Parser(data, start + offset);
      cmap.format = p.parseUShort();
      if (cmap.format === 12) {
        parseCmapTableFormat12(cmap, p);
      } else if (cmap.format === 4) {
        parseCmapTableFormat4(cmap, p, data, start, offset);
      } else {
        throw new Error("Only format 4 and 12 cmap tables are supported (found format " + cmap.format + ").");
      }
      return cmap;
    }
    function addSegment(t, code, glyphIndex) {
      t.segments.push({
        end: code,
        start: code,
        delta: -(code - glyphIndex),
        offset: 0,
        glyphIndex
      });
    }
    function addTerminatorSegment(t) {
      t.segments.push({
        end: 65535,
        start: 65535,
        delta: 1,
        offset: 0
      });
    }
    function makeCmapTable(glyphs) {
      var isPlan0Only = true;
      var i;
      for (i = glyphs.length - 1;i > 0; i -= 1) {
        var g = glyphs.get(i);
        if (g.unicode > 65535) {
          console.log("Adding CMAP format 12 (needed!)");
          isPlan0Only = false;
          break;
        }
      }
      var cmapTable = [
        { name: "version", type: "USHORT", value: 0 },
        { name: "numTables", type: "USHORT", value: isPlan0Only ? 1 : 2 },
        { name: "platformID", type: "USHORT", value: 3 },
        { name: "encodingID", type: "USHORT", value: 1 },
        { name: "offset", type: "ULONG", value: isPlan0Only ? 12 : 12 + 8 }
      ];
      if (!isPlan0Only) {
        cmapTable = cmapTable.concat([
          { name: "cmap12PlatformID", type: "USHORT", value: 3 },
          { name: "cmap12EncodingID", type: "USHORT", value: 10 },
          { name: "cmap12Offset", type: "ULONG", value: 0 }
        ]);
      }
      cmapTable = cmapTable.concat([
        { name: "format", type: "USHORT", value: 4 },
        { name: "cmap4Length", type: "USHORT", value: 0 },
        { name: "language", type: "USHORT", value: 0 },
        { name: "segCountX2", type: "USHORT", value: 0 },
        { name: "searchRange", type: "USHORT", value: 0 },
        { name: "entrySelector", type: "USHORT", value: 0 },
        { name: "rangeShift", type: "USHORT", value: 0 }
      ]);
      var t = new table.Table("cmap", cmapTable);
      t.segments = [];
      for (i = 0;i < glyphs.length; i += 1) {
        var glyph = glyphs.get(i);
        for (var j = 0;j < glyph.unicodes.length; j += 1) {
          addSegment(t, glyph.unicodes[j], i);
        }
        t.segments = t.segments.sort(function(a, b) {
          return a.start - b.start;
        });
      }
      addTerminatorSegment(t);
      var segCount = t.segments.length;
      var segCountToRemove = 0;
      var endCounts = [];
      var startCounts = [];
      var idDeltas = [];
      var idRangeOffsets = [];
      var glyphIds = [];
      var cmap12Groups = [];
      for (i = 0;i < segCount; i += 1) {
        var segment = t.segments[i];
        if (segment.end <= 65535 && segment.start <= 65535) {
          endCounts = endCounts.concat({ name: "end_" + i, type: "USHORT", value: segment.end });
          startCounts = startCounts.concat({ name: "start_" + i, type: "USHORT", value: segment.start });
          idDeltas = idDeltas.concat({ name: "idDelta_" + i, type: "SHORT", value: segment.delta });
          idRangeOffsets = idRangeOffsets.concat({ name: "idRangeOffset_" + i, type: "USHORT", value: segment.offset });
          if (segment.glyphId !== undefined) {
            glyphIds = glyphIds.concat({ name: "glyph_" + i, type: "USHORT", value: segment.glyphId });
          }
        } else {
          segCountToRemove += 1;
        }
        if (!isPlan0Only && segment.glyphIndex !== undefined) {
          cmap12Groups = cmap12Groups.concat({ name: "cmap12Start_" + i, type: "ULONG", value: segment.start });
          cmap12Groups = cmap12Groups.concat({ name: "cmap12End_" + i, type: "ULONG", value: segment.end });
          cmap12Groups = cmap12Groups.concat({ name: "cmap12Glyph_" + i, type: "ULONG", value: segment.glyphIndex });
        }
      }
      t.segCountX2 = (segCount - segCountToRemove) * 2;
      t.searchRange = Math.pow(2, Math.floor(Math.log(segCount - segCountToRemove) / Math.log(2))) * 2;
      t.entrySelector = Math.log(t.searchRange / 2) / Math.log(2);
      t.rangeShift = t.segCountX2 - t.searchRange;
      t.fields = t.fields.concat(endCounts);
      t.fields.push({ name: "reservedPad", type: "USHORT", value: 0 });
      t.fields = t.fields.concat(startCounts);
      t.fields = t.fields.concat(idDeltas);
      t.fields = t.fields.concat(idRangeOffsets);
      t.fields = t.fields.concat(glyphIds);
      t.cmap4Length = 14 + endCounts.length * 2 + 2 + startCounts.length * 2 + idDeltas.length * 2 + idRangeOffsets.length * 2 + glyphIds.length * 2;
      if (!isPlan0Only) {
        var cmap12Length = 16 + cmap12Groups.length * 4;
        t.cmap12Offset = 12 + 2 * 2 + 4 + t.cmap4Length;
        t.fields = t.fields.concat([
          { name: "cmap12Format", type: "USHORT", value: 12 },
          { name: "cmap12Reserved", type: "USHORT", value: 0 },
          { name: "cmap12Length", type: "ULONG", value: cmap12Length },
          { name: "cmap12Language", type: "ULONG", value: 0 },
          { name: "cmap12nGroups", type: "ULONG", value: cmap12Groups.length / 3 }
        ]);
        t.fields = t.fields.concat(cmap12Groups);
      }
      return t;
    }
    var cmap = { parse: parseCmapTable, make: makeCmapTable };
    var cffStandardStrings = [
      ".notdef",
      "space",
      "exclam",
      "quotedbl",
      "numbersign",
      "dollar",
      "percent",
      "ampersand",
      "quoteright",
      "parenleft",
      "parenright",
      "asterisk",
      "plus",
      "comma",
      "hyphen",
      "period",
      "slash",
      "zero",
      "one",
      "two",
      "three",
      "four",
      "five",
      "six",
      "seven",
      "eight",
      "nine",
      "colon",
      "semicolon",
      "less",
      "equal",
      "greater",
      "question",
      "at",
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "G",
      "H",
      "I",
      "J",
      "K",
      "L",
      "M",
      "N",
      "O",
      "P",
      "Q",
      "R",
      "S",
      "T",
      "U",
      "V",
      "W",
      "X",
      "Y",
      "Z",
      "bracketleft",
      "backslash",
      "bracketright",
      "asciicircum",
      "underscore",
      "quoteleft",
      "a",
      "b",
      "c",
      "d",
      "e",
      "f",
      "g",
      "h",
      "i",
      "j",
      "k",
      "l",
      "m",
      "n",
      "o",
      "p",
      "q",
      "r",
      "s",
      "t",
      "u",
      "v",
      "w",
      "x",
      "y",
      "z",
      "braceleft",
      "bar",
      "braceright",
      "asciitilde",
      "exclamdown",
      "cent",
      "sterling",
      "fraction",
      "yen",
      "florin",
      "section",
      "currency",
      "quotesingle",
      "quotedblleft",
      "guillemotleft",
      "guilsinglleft",
      "guilsinglright",
      "fi",
      "fl",
      "endash",
      "dagger",
      "daggerdbl",
      "periodcentered",
      "paragraph",
      "bullet",
      "quotesinglbase",
      "quotedblbase",
      "quotedblright",
      "guillemotright",
      "ellipsis",
      "perthousand",
      "questiondown",
      "grave",
      "acute",
      "circumflex",
      "tilde",
      "macron",
      "breve",
      "dotaccent",
      "dieresis",
      "ring",
      "cedilla",
      "hungarumlaut",
      "ogonek",
      "caron",
      "emdash",
      "AE",
      "ordfeminine",
      "Lslash",
      "Oslash",
      "OE",
      "ordmasculine",
      "ae",
      "dotlessi",
      "lslash",
      "oslash",
      "oe",
      "germandbls",
      "onesuperior",
      "logicalnot",
      "mu",
      "trademark",
      "Eth",
      "onehalf",
      "plusminus",
      "Thorn",
      "onequarter",
      "divide",
      "brokenbar",
      "degree",
      "thorn",
      "threequarters",
      "twosuperior",
      "registered",
      "minus",
      "eth",
      "multiply",
      "threesuperior",
      "copyright",
      "Aacute",
      "Acircumflex",
      "Adieresis",
      "Agrave",
      "Aring",
      "Atilde",
      "Ccedilla",
      "Eacute",
      "Ecircumflex",
      "Edieresis",
      "Egrave",
      "Iacute",
      "Icircumflex",
      "Idieresis",
      "Igrave",
      "Ntilde",
      "Oacute",
      "Ocircumflex",
      "Odieresis",
      "Ograve",
      "Otilde",
      "Scaron",
      "Uacute",
      "Ucircumflex",
      "Udieresis",
      "Ugrave",
      "Yacute",
      "Ydieresis",
      "Zcaron",
      "aacute",
      "acircumflex",
      "adieresis",
      "agrave",
      "aring",
      "atilde",
      "ccedilla",
      "eacute",
      "ecircumflex",
      "edieresis",
      "egrave",
      "iacute",
      "icircumflex",
      "idieresis",
      "igrave",
      "ntilde",
      "oacute",
      "ocircumflex",
      "odieresis",
      "ograve",
      "otilde",
      "scaron",
      "uacute",
      "ucircumflex",
      "udieresis",
      "ugrave",
      "yacute",
      "ydieresis",
      "zcaron",
      "exclamsmall",
      "Hungarumlautsmall",
      "dollaroldstyle",
      "dollarsuperior",
      "ampersandsmall",
      "Acutesmall",
      "parenleftsuperior",
      "parenrightsuperior",
      "266 ff",
      "onedotenleader",
      "zerooldstyle",
      "oneoldstyle",
      "twooldstyle",
      "threeoldstyle",
      "fouroldstyle",
      "fiveoldstyle",
      "sixoldstyle",
      "sevenoldstyle",
      "eightoldstyle",
      "nineoldstyle",
      "commasuperior",
      "threequartersemdash",
      "periodsuperior",
      "questionsmall",
      "asuperior",
      "bsuperior",
      "centsuperior",
      "dsuperior",
      "esuperior",
      "isuperior",
      "lsuperior",
      "msuperior",
      "nsuperior",
      "osuperior",
      "rsuperior",
      "ssuperior",
      "tsuperior",
      "ff",
      "ffi",
      "ffl",
      "parenleftinferior",
      "parenrightinferior",
      "Circumflexsmall",
      "hyphensuperior",
      "Gravesmall",
      "Asmall",
      "Bsmall",
      "Csmall",
      "Dsmall",
      "Esmall",
      "Fsmall",
      "Gsmall",
      "Hsmall",
      "Ismall",
      "Jsmall",
      "Ksmall",
      "Lsmall",
      "Msmall",
      "Nsmall",
      "Osmall",
      "Psmall",
      "Qsmall",
      "Rsmall",
      "Ssmall",
      "Tsmall",
      "Usmall",
      "Vsmall",
      "Wsmall",
      "Xsmall",
      "Ysmall",
      "Zsmall",
      "colonmonetary",
      "onefitted",
      "rupiah",
      "Tildesmall",
      "exclamdownsmall",
      "centoldstyle",
      "Lslashsmall",
      "Scaronsmall",
      "Zcaronsmall",
      "Dieresissmall",
      "Brevesmall",
      "Caronsmall",
      "Dotaccentsmall",
      "Macronsmall",
      "figuredash",
      "hypheninferior",
      "Ogoneksmall",
      "Ringsmall",
      "Cedillasmall",
      "questiondownsmall",
      "oneeighth",
      "threeeighths",
      "fiveeighths",
      "seveneighths",
      "onethird",
      "twothirds",
      "zerosuperior",
      "foursuperior",
      "fivesuperior",
      "sixsuperior",
      "sevensuperior",
      "eightsuperior",
      "ninesuperior",
      "zeroinferior",
      "oneinferior",
      "twoinferior",
      "threeinferior",
      "fourinferior",
      "fiveinferior",
      "sixinferior",
      "seveninferior",
      "eightinferior",
      "nineinferior",
      "centinferior",
      "dollarinferior",
      "periodinferior",
      "commainferior",
      "Agravesmall",
      "Aacutesmall",
      "Acircumflexsmall",
      "Atildesmall",
      "Adieresissmall",
      "Aringsmall",
      "AEsmall",
      "Ccedillasmall",
      "Egravesmall",
      "Eacutesmall",
      "Ecircumflexsmall",
      "Edieresissmall",
      "Igravesmall",
      "Iacutesmall",
      "Icircumflexsmall",
      "Idieresissmall",
      "Ethsmall",
      "Ntildesmall",
      "Ogravesmall",
      "Oacutesmall",
      "Ocircumflexsmall",
      "Otildesmall",
      "Odieresissmall",
      "OEsmall",
      "Oslashsmall",
      "Ugravesmall",
      "Uacutesmall",
      "Ucircumflexsmall",
      "Udieresissmall",
      "Yacutesmall",
      "Thornsmall",
      "Ydieresissmall",
      "001.000",
      "001.001",
      "001.002",
      "001.003",
      "Black",
      "Bold",
      "Book",
      "Light",
      "Medium",
      "Regular",
      "Roman",
      "Semibold"
    ];
    var cffStandardEncoding = [
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "space",
      "exclam",
      "quotedbl",
      "numbersign",
      "dollar",
      "percent",
      "ampersand",
      "quoteright",
      "parenleft",
      "parenright",
      "asterisk",
      "plus",
      "comma",
      "hyphen",
      "period",
      "slash",
      "zero",
      "one",
      "two",
      "three",
      "four",
      "five",
      "six",
      "seven",
      "eight",
      "nine",
      "colon",
      "semicolon",
      "less",
      "equal",
      "greater",
      "question",
      "at",
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "G",
      "H",
      "I",
      "J",
      "K",
      "L",
      "M",
      "N",
      "O",
      "P",
      "Q",
      "R",
      "S",
      "T",
      "U",
      "V",
      "W",
      "X",
      "Y",
      "Z",
      "bracketleft",
      "backslash",
      "bracketright",
      "asciicircum",
      "underscore",
      "quoteleft",
      "a",
      "b",
      "c",
      "d",
      "e",
      "f",
      "g",
      "h",
      "i",
      "j",
      "k",
      "l",
      "m",
      "n",
      "o",
      "p",
      "q",
      "r",
      "s",
      "t",
      "u",
      "v",
      "w",
      "x",
      "y",
      "z",
      "braceleft",
      "bar",
      "braceright",
      "asciitilde",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "exclamdown",
      "cent",
      "sterling",
      "fraction",
      "yen",
      "florin",
      "section",
      "currency",
      "quotesingle",
      "quotedblleft",
      "guillemotleft",
      "guilsinglleft",
      "guilsinglright",
      "fi",
      "fl",
      "",
      "endash",
      "dagger",
      "daggerdbl",
      "periodcentered",
      "",
      "paragraph",
      "bullet",
      "quotesinglbase",
      "quotedblbase",
      "quotedblright",
      "guillemotright",
      "ellipsis",
      "perthousand",
      "",
      "questiondown",
      "",
      "grave",
      "acute",
      "circumflex",
      "tilde",
      "macron",
      "breve",
      "dotaccent",
      "dieresis",
      "",
      "ring",
      "cedilla",
      "",
      "hungarumlaut",
      "ogonek",
      "caron",
      "emdash",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "AE",
      "",
      "ordfeminine",
      "",
      "",
      "",
      "",
      "Lslash",
      "Oslash",
      "OE",
      "ordmasculine",
      "",
      "",
      "",
      "",
      "",
      "ae",
      "",
      "",
      "",
      "dotlessi",
      "",
      "",
      "lslash",
      "oslash",
      "oe",
      "germandbls"
    ];
    var cffExpertEncoding = [
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "space",
      "exclamsmall",
      "Hungarumlautsmall",
      "",
      "dollaroldstyle",
      "dollarsuperior",
      "ampersandsmall",
      "Acutesmall",
      "parenleftsuperior",
      "parenrightsuperior",
      "twodotenleader",
      "onedotenleader",
      "comma",
      "hyphen",
      "period",
      "fraction",
      "zerooldstyle",
      "oneoldstyle",
      "twooldstyle",
      "threeoldstyle",
      "fouroldstyle",
      "fiveoldstyle",
      "sixoldstyle",
      "sevenoldstyle",
      "eightoldstyle",
      "nineoldstyle",
      "colon",
      "semicolon",
      "commasuperior",
      "threequartersemdash",
      "periodsuperior",
      "questionsmall",
      "",
      "asuperior",
      "bsuperior",
      "centsuperior",
      "dsuperior",
      "esuperior",
      "",
      "",
      "isuperior",
      "",
      "",
      "lsuperior",
      "msuperior",
      "nsuperior",
      "osuperior",
      "",
      "",
      "rsuperior",
      "ssuperior",
      "tsuperior",
      "",
      "ff",
      "fi",
      "fl",
      "ffi",
      "ffl",
      "parenleftinferior",
      "",
      "parenrightinferior",
      "Circumflexsmall",
      "hyphensuperior",
      "Gravesmall",
      "Asmall",
      "Bsmall",
      "Csmall",
      "Dsmall",
      "Esmall",
      "Fsmall",
      "Gsmall",
      "Hsmall",
      "Ismall",
      "Jsmall",
      "Ksmall",
      "Lsmall",
      "Msmall",
      "Nsmall",
      "Osmall",
      "Psmall",
      "Qsmall",
      "Rsmall",
      "Ssmall",
      "Tsmall",
      "Usmall",
      "Vsmall",
      "Wsmall",
      "Xsmall",
      "Ysmall",
      "Zsmall",
      "colonmonetary",
      "onefitted",
      "rupiah",
      "Tildesmall",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "exclamdownsmall",
      "centoldstyle",
      "Lslashsmall",
      "",
      "",
      "Scaronsmall",
      "Zcaronsmall",
      "Dieresissmall",
      "Brevesmall",
      "Caronsmall",
      "",
      "Dotaccentsmall",
      "",
      "",
      "Macronsmall",
      "",
      "",
      "figuredash",
      "hypheninferior",
      "",
      "",
      "Ogoneksmall",
      "Ringsmall",
      "Cedillasmall",
      "",
      "",
      "",
      "onequarter",
      "onehalf",
      "threequarters",
      "questiondownsmall",
      "oneeighth",
      "threeeighths",
      "fiveeighths",
      "seveneighths",
      "onethird",
      "twothirds",
      "",
      "",
      "zerosuperior",
      "onesuperior",
      "twosuperior",
      "threesuperior",
      "foursuperior",
      "fivesuperior",
      "sixsuperior",
      "sevensuperior",
      "eightsuperior",
      "ninesuperior",
      "zeroinferior",
      "oneinferior",
      "twoinferior",
      "threeinferior",
      "fourinferior",
      "fiveinferior",
      "sixinferior",
      "seveninferior",
      "eightinferior",
      "nineinferior",
      "centinferior",
      "dollarinferior",
      "periodinferior",
      "commainferior",
      "Agravesmall",
      "Aacutesmall",
      "Acircumflexsmall",
      "Atildesmall",
      "Adieresissmall",
      "Aringsmall",
      "AEsmall",
      "Ccedillasmall",
      "Egravesmall",
      "Eacutesmall",
      "Ecircumflexsmall",
      "Edieresissmall",
      "Igravesmall",
      "Iacutesmall",
      "Icircumflexsmall",
      "Idieresissmall",
      "Ethsmall",
      "Ntildesmall",
      "Ogravesmall",
      "Oacutesmall",
      "Ocircumflexsmall",
      "Otildesmall",
      "Odieresissmall",
      "OEsmall",
      "Oslashsmall",
      "Ugravesmall",
      "Uacutesmall",
      "Ucircumflexsmall",
      "Udieresissmall",
      "Yacutesmall",
      "Thornsmall",
      "Ydieresissmall"
    ];
    var standardNames = [
      ".notdef",
      ".null",
      "nonmarkingreturn",
      "space",
      "exclam",
      "quotedbl",
      "numbersign",
      "dollar",
      "percent",
      "ampersand",
      "quotesingle",
      "parenleft",
      "parenright",
      "asterisk",
      "plus",
      "comma",
      "hyphen",
      "period",
      "slash",
      "zero",
      "one",
      "two",
      "three",
      "four",
      "five",
      "six",
      "seven",
      "eight",
      "nine",
      "colon",
      "semicolon",
      "less",
      "equal",
      "greater",
      "question",
      "at",
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "G",
      "H",
      "I",
      "J",
      "K",
      "L",
      "M",
      "N",
      "O",
      "P",
      "Q",
      "R",
      "S",
      "T",
      "U",
      "V",
      "W",
      "X",
      "Y",
      "Z",
      "bracketleft",
      "backslash",
      "bracketright",
      "asciicircum",
      "underscore",
      "grave",
      "a",
      "b",
      "c",
      "d",
      "e",
      "f",
      "g",
      "h",
      "i",
      "j",
      "k",
      "l",
      "m",
      "n",
      "o",
      "p",
      "q",
      "r",
      "s",
      "t",
      "u",
      "v",
      "w",
      "x",
      "y",
      "z",
      "braceleft",
      "bar",
      "braceright",
      "asciitilde",
      "Adieresis",
      "Aring",
      "Ccedilla",
      "Eacute",
      "Ntilde",
      "Odieresis",
      "Udieresis",
      "aacute",
      "agrave",
      "acircumflex",
      "adieresis",
      "atilde",
      "aring",
      "ccedilla",
      "eacute",
      "egrave",
      "ecircumflex",
      "edieresis",
      "iacute",
      "igrave",
      "icircumflex",
      "idieresis",
      "ntilde",
      "oacute",
      "ograve",
      "ocircumflex",
      "odieresis",
      "otilde",
      "uacute",
      "ugrave",
      "ucircumflex",
      "udieresis",
      "dagger",
      "degree",
      "cent",
      "sterling",
      "section",
      "bullet",
      "paragraph",
      "germandbls",
      "registered",
      "copyright",
      "trademark",
      "acute",
      "dieresis",
      "notequal",
      "AE",
      "Oslash",
      "infinity",
      "plusminus",
      "lessequal",
      "greaterequal",
      "yen",
      "mu",
      "partialdiff",
      "summation",
      "product",
      "pi",
      "integral",
      "ordfeminine",
      "ordmasculine",
      "Omega",
      "ae",
      "oslash",
      "questiondown",
      "exclamdown",
      "logicalnot",
      "radical",
      "florin",
      "approxequal",
      "Delta",
      "guillemotleft",
      "guillemotright",
      "ellipsis",
      "nonbreakingspace",
      "Agrave",
      "Atilde",
      "Otilde",
      "OE",
      "oe",
      "endash",
      "emdash",
      "quotedblleft",
      "quotedblright",
      "quoteleft",
      "quoteright",
      "divide",
      "lozenge",
      "ydieresis",
      "Ydieresis",
      "fraction",
      "currency",
      "guilsinglleft",
      "guilsinglright",
      "fi",
      "fl",
      "daggerdbl",
      "periodcentered",
      "quotesinglbase",
      "quotedblbase",
      "perthousand",
      "Acircumflex",
      "Ecircumflex",
      "Aacute",
      "Edieresis",
      "Egrave",
      "Iacute",
      "Icircumflex",
      "Idieresis",
      "Igrave",
      "Oacute",
      "Ocircumflex",
      "apple",
      "Ograve",
      "Uacute",
      "Ucircumflex",
      "Ugrave",
      "dotlessi",
      "circumflex",
      "tilde",
      "macron",
      "breve",
      "dotaccent",
      "ring",
      "cedilla",
      "hungarumlaut",
      "ogonek",
      "caron",
      "Lslash",
      "lslash",
      "Scaron",
      "scaron",
      "Zcaron",
      "zcaron",
      "brokenbar",
      "Eth",
      "eth",
      "Yacute",
      "yacute",
      "Thorn",
      "thorn",
      "minus",
      "multiply",
      "onesuperior",
      "twosuperior",
      "threesuperior",
      "onehalf",
      "onequarter",
      "threequarters",
      "franc",
      "Gbreve",
      "gbreve",
      "Idotaccent",
      "Scedilla",
      "scedilla",
      "Cacute",
      "cacute",
      "Ccaron",
      "ccaron",
      "dcroat"
    ];
    function DefaultEncoding(font) {
      this.font = font;
    }
    DefaultEncoding.prototype.charToGlyphIndex = function(c) {
      var code = c.codePointAt(0);
      var glyphs = this.font.glyphs;
      if (glyphs) {
        for (var i = 0;i < glyphs.length; i += 1) {
          var glyph = glyphs.get(i);
          for (var j = 0;j < glyph.unicodes.length; j += 1) {
            if (glyph.unicodes[j] === code) {
              return i;
            }
          }
        }
      }
      return null;
    };
    function CmapEncoding(cmap) {
      this.cmap = cmap;
    }
    CmapEncoding.prototype.charToGlyphIndex = function(c) {
      return this.cmap.glyphIndexMap[c.codePointAt(0)] || 0;
    };
    function CffEncoding(encoding, charset) {
      this.encoding = encoding;
      this.charset = charset;
    }
    CffEncoding.prototype.charToGlyphIndex = function(s) {
      var code = s.codePointAt(0);
      var charName = this.encoding[code];
      return this.charset.indexOf(charName);
    };
    function GlyphNames(post) {
      switch (post.version) {
        case 1:
          this.names = standardNames.slice();
          break;
        case 2:
          this.names = new Array(post.numberOfGlyphs);
          for (var i = 0;i < post.numberOfGlyphs; i++) {
            if (post.glyphNameIndex[i] < standardNames.length) {
              this.names[i] = standardNames[post.glyphNameIndex[i]];
            } else {
              this.names[i] = post.names[post.glyphNameIndex[i] - standardNames.length];
            }
          }
          break;
        case 2.5:
          this.names = new Array(post.numberOfGlyphs);
          for (var i$1 = 0;i$1 < post.numberOfGlyphs; i$1++) {
            this.names[i$1] = standardNames[i$1 + post.glyphNameIndex[i$1]];
          }
          break;
        case 3:
          this.names = [];
          break;
        default:
          this.names = [];
          break;
      }
    }
    GlyphNames.prototype.nameToGlyphIndex = function(name) {
      return this.names.indexOf(name);
    };
    GlyphNames.prototype.glyphIndexToName = function(gid) {
      return this.names[gid];
    };
    function addGlyphNamesAll(font) {
      var glyph;
      var glyphIndexMap = font.tables.cmap.glyphIndexMap;
      var charCodes = Object.keys(glyphIndexMap);
      for (var i = 0;i < charCodes.length; i += 1) {
        var c = charCodes[i];
        var glyphIndex = glyphIndexMap[c];
        glyph = font.glyphs.get(glyphIndex);
        glyph.addUnicode(parseInt(c));
      }
      for (var i$1 = 0;i$1 < font.glyphs.length; i$1 += 1) {
        glyph = font.glyphs.get(i$1);
        if (font.cffEncoding) {
          if (font.isCIDFont) {
            glyph.name = "gid" + i$1;
          } else {
            glyph.name = font.cffEncoding.charset[i$1];
          }
        } else if (font.glyphNames.names) {
          glyph.name = font.glyphNames.glyphIndexToName(i$1);
        }
      }
    }
    function addGlyphNamesToUnicodeMap(font) {
      font._IndexToUnicodeMap = {};
      var glyphIndexMap = font.tables.cmap.glyphIndexMap;
      var charCodes = Object.keys(glyphIndexMap);
      for (var i = 0;i < charCodes.length; i += 1) {
        var c = charCodes[i];
        var glyphIndex = glyphIndexMap[c];
        if (font._IndexToUnicodeMap[glyphIndex] === undefined) {
          font._IndexToUnicodeMap[glyphIndex] = {
            unicodes: [parseInt(c)]
          };
        } else {
          font._IndexToUnicodeMap[glyphIndex].unicodes.push(parseInt(c));
        }
      }
    }
    function addGlyphNames(font, opt) {
      if (opt.lowMemory) {
        addGlyphNamesToUnicodeMap(font);
      } else {
        addGlyphNamesAll(font);
      }
    }
    function line(ctx, x1, y1, x2, y2) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    var draw = { line };
    function getPathDefinition(glyph, path) {
      var _path = path || new Path;
      return {
        configurable: true,
        get: function() {
          if (typeof _path === "function") {
            _path = _path();
          }
          return _path;
        },
        set: function(p) {
          _path = p;
        }
      };
    }
    function Glyph(options) {
      this.bindConstructorValues(options);
    }
    Glyph.prototype.bindConstructorValues = function(options) {
      this.index = options.index || 0;
      this.name = options.name || null;
      this.unicode = options.unicode || undefined;
      this.unicodes = options.unicodes || options.unicode !== undefined ? [options.unicode] : [];
      if ("xMin" in options) {
        this.xMin = options.xMin;
      }
      if ("yMin" in options) {
        this.yMin = options.yMin;
      }
      if ("xMax" in options) {
        this.xMax = options.xMax;
      }
      if ("yMax" in options) {
        this.yMax = options.yMax;
      }
      if ("advanceWidth" in options) {
        this.advanceWidth = options.advanceWidth;
      }
      Object.defineProperty(this, "path", getPathDefinition(this, options.path));
    };
    Glyph.prototype.addUnicode = function(unicode) {
      if (this.unicodes.length === 0) {
        this.unicode = unicode;
      }
      this.unicodes.push(unicode);
    };
    Glyph.prototype.getBoundingBox = function() {
      return this.path.getBoundingBox();
    };
    Glyph.prototype.getPath = function(x, y, fontSize, options, font) {
      x = x !== undefined ? x : 0;
      y = y !== undefined ? y : 0;
      fontSize = fontSize !== undefined ? fontSize : 72;
      var commands;
      var hPoints;
      if (!options) {
        options = {};
      }
      var xScale = options.xScale;
      var yScale = options.yScale;
      if (options.hinting && font && font.hinting) {
        hPoints = this.path && font.hinting.exec(this, fontSize);
      }
      if (hPoints) {
        commands = font.hinting.getCommands(hPoints);
        x = Math.round(x);
        y = Math.round(y);
        xScale = yScale = 1;
      } else {
        commands = this.path.commands;
        var scale = 1 / (this.path.unitsPerEm || 1000) * fontSize;
        if (xScale === undefined) {
          xScale = scale;
        }
        if (yScale === undefined) {
          yScale = scale;
        }
      }
      var p = new Path;
      for (var i = 0;i < commands.length; i += 1) {
        var cmd = commands[i];
        if (cmd.type === "M") {
          p.moveTo(x + cmd.x * xScale, y + -cmd.y * yScale);
        } else if (cmd.type === "L") {
          p.lineTo(x + cmd.x * xScale, y + -cmd.y * yScale);
        } else if (cmd.type === "Q") {
          p.quadraticCurveTo(x + cmd.x1 * xScale, y + -cmd.y1 * yScale, x + cmd.x * xScale, y + -cmd.y * yScale);
        } else if (cmd.type === "C") {
          p.curveTo(x + cmd.x1 * xScale, y + -cmd.y1 * yScale, x + cmd.x2 * xScale, y + -cmd.y2 * yScale, x + cmd.x * xScale, y + -cmd.y * yScale);
        } else if (cmd.type === "Z") {
          p.closePath();
        }
      }
      return p;
    };
    Glyph.prototype.getContours = function() {
      if (this.points === undefined) {
        return [];
      }
      var contours = [];
      var currentContour = [];
      for (var i = 0;i < this.points.length; i += 1) {
        var pt = this.points[i];
        currentContour.push(pt);
        if (pt.lastPointOfContour) {
          contours.push(currentContour);
          currentContour = [];
        }
      }
      check.argument(currentContour.length === 0, "There are still points left in the current contour.");
      return contours;
    };
    Glyph.prototype.getMetrics = function() {
      var commands = this.path.commands;
      var xCoords = [];
      var yCoords = [];
      for (var i = 0;i < commands.length; i += 1) {
        var cmd = commands[i];
        if (cmd.type !== "Z") {
          xCoords.push(cmd.x);
          yCoords.push(cmd.y);
        }
        if (cmd.type === "Q" || cmd.type === "C") {
          xCoords.push(cmd.x1);
          yCoords.push(cmd.y1);
        }
        if (cmd.type === "C") {
          xCoords.push(cmd.x2);
          yCoords.push(cmd.y2);
        }
      }
      var metrics = {
        xMin: Math.min.apply(null, xCoords),
        yMin: Math.min.apply(null, yCoords),
        xMax: Math.max.apply(null, xCoords),
        yMax: Math.max.apply(null, yCoords),
        leftSideBearing: this.leftSideBearing
      };
      if (!isFinite(metrics.xMin)) {
        metrics.xMin = 0;
      }
      if (!isFinite(metrics.xMax)) {
        metrics.xMax = this.advanceWidth;
      }
      if (!isFinite(metrics.yMin)) {
        metrics.yMin = 0;
      }
      if (!isFinite(metrics.yMax)) {
        metrics.yMax = 0;
      }
      metrics.rightSideBearing = this.advanceWidth - metrics.leftSideBearing - (metrics.xMax - metrics.xMin);
      return metrics;
    };
    Glyph.prototype.draw = function(ctx, x, y, fontSize, options) {
      this.getPath(x, y, fontSize, options).draw(ctx);
    };
    Glyph.prototype.drawPoints = function(ctx, x, y, fontSize) {
      function drawCircles(l, x, y, scale) {
        ctx.beginPath();
        for (var j = 0;j < l.length; j += 1) {
          ctx.moveTo(x + l[j].x * scale, y + l[j].y * scale);
          ctx.arc(x + l[j].x * scale, y + l[j].y * scale, 2, 0, Math.PI * 2, false);
        }
        ctx.closePath();
        ctx.fill();
      }
      x = x !== undefined ? x : 0;
      y = y !== undefined ? y : 0;
      fontSize = fontSize !== undefined ? fontSize : 24;
      var scale = 1 / this.path.unitsPerEm * fontSize;
      var blueCircles = [];
      var redCircles = [];
      var path = this.path;
      for (var i = 0;i < path.commands.length; i += 1) {
        var cmd = path.commands[i];
        if (cmd.x !== undefined) {
          blueCircles.push({ x: cmd.x, y: -cmd.y });
        }
        if (cmd.x1 !== undefined) {
          redCircles.push({ x: cmd.x1, y: -cmd.y1 });
        }
        if (cmd.x2 !== undefined) {
          redCircles.push({ x: cmd.x2, y: -cmd.y2 });
        }
      }
      ctx.fillStyle = "blue";
      drawCircles(blueCircles, x, y, scale);
      ctx.fillStyle = "red";
      drawCircles(redCircles, x, y, scale);
    };
    Glyph.prototype.drawMetrics = function(ctx, x, y, fontSize) {
      var scale;
      x = x !== undefined ? x : 0;
      y = y !== undefined ? y : 0;
      fontSize = fontSize !== undefined ? fontSize : 24;
      scale = 1 / this.path.unitsPerEm * fontSize;
      ctx.lineWidth = 1;
      ctx.strokeStyle = "black";
      draw.line(ctx, x, -1e4, x, 1e4);
      draw.line(ctx, -1e4, y, 1e4, y);
      var xMin = this.xMin || 0;
      var yMin = this.yMin || 0;
      var xMax = this.xMax || 0;
      var yMax = this.yMax || 0;
      var advanceWidth = this.advanceWidth || 0;
      ctx.strokeStyle = "blue";
      draw.line(ctx, x + xMin * scale, -1e4, x + xMin * scale, 1e4);
      draw.line(ctx, x + xMax * scale, -1e4, x + xMax * scale, 1e4);
      draw.line(ctx, -1e4, y + -yMin * scale, 1e4, y + -yMin * scale);
      draw.line(ctx, -1e4, y + -yMax * scale, 1e4, y + -yMax * scale);
      ctx.strokeStyle = "green";
      draw.line(ctx, x + advanceWidth * scale, -1e4, x + advanceWidth * scale, 1e4);
    };
    function defineDependentProperty(glyph, externalName, internalName) {
      Object.defineProperty(glyph, externalName, {
        get: function() {
          glyph.path;
          return glyph[internalName];
        },
        set: function(newValue) {
          glyph[internalName] = newValue;
        },
        enumerable: true,
        configurable: true
      });
    }
    function GlyphSet(font, glyphs) {
      this.font = font;
      this.glyphs = {};
      if (Array.isArray(glyphs)) {
        for (var i = 0;i < glyphs.length; i++) {
          var glyph = glyphs[i];
          glyph.path.unitsPerEm = font.unitsPerEm;
          this.glyphs[i] = glyph;
        }
      }
      this.length = glyphs && glyphs.length || 0;
    }
    GlyphSet.prototype.get = function(index) {
      if (this.glyphs[index] === undefined) {
        this.font._push(index);
        if (typeof this.glyphs[index] === "function") {
          this.glyphs[index] = this.glyphs[index]();
        }
        var glyph = this.glyphs[index];
        var unicodeObj = this.font._IndexToUnicodeMap[index];
        if (unicodeObj) {
          for (var j = 0;j < unicodeObj.unicodes.length; j++) {
            glyph.addUnicode(unicodeObj.unicodes[j]);
          }
        }
        if (this.font.cffEncoding) {
          if (this.font.isCIDFont) {
            glyph.name = "gid" + index;
          } else {
            glyph.name = this.font.cffEncoding.charset[index];
          }
        } else if (this.font.glyphNames.names) {
          glyph.name = this.font.glyphNames.glyphIndexToName(index);
        }
        this.glyphs[index].advanceWidth = this.font._hmtxTableData[index].advanceWidth;
        this.glyphs[index].leftSideBearing = this.font._hmtxTableData[index].leftSideBearing;
      } else {
        if (typeof this.glyphs[index] === "function") {
          this.glyphs[index] = this.glyphs[index]();
        }
      }
      return this.glyphs[index];
    };
    GlyphSet.prototype.push = function(index, loader) {
      this.glyphs[index] = loader;
      this.length++;
    };
    function glyphLoader(font, index) {
      return new Glyph({ index, font });
    }
    function ttfGlyphLoader(font, index, parseGlyph, data, position, buildPath) {
      return function() {
        var glyph = new Glyph({ index, font });
        glyph.path = function() {
          parseGlyph(glyph, data, position);
          var path = buildPath(font.glyphs, glyph);
          path.unitsPerEm = font.unitsPerEm;
          return path;
        };
        defineDependentProperty(glyph, "xMin", "_xMin");
        defineDependentProperty(glyph, "xMax", "_xMax");
        defineDependentProperty(glyph, "yMin", "_yMin");
        defineDependentProperty(glyph, "yMax", "_yMax");
        return glyph;
      };
    }
    function cffGlyphLoader(font, index, parseCFFCharstring, charstring) {
      return function() {
        var glyph = new Glyph({ index, font });
        glyph.path = function() {
          var path = parseCFFCharstring(font, glyph, charstring);
          path.unitsPerEm = font.unitsPerEm;
          return path;
        };
        return glyph;
      };
    }
    var glyphset = { GlyphSet, glyphLoader, ttfGlyphLoader, cffGlyphLoader };
    function equals(a, b) {
      if (a === b) {
        return true;
      } else if (Array.isArray(a) && Array.isArray(b)) {
        if (a.length !== b.length) {
          return false;
        }
        for (var i = 0;i < a.length; i += 1) {
          if (!equals(a[i], b[i])) {
            return false;
          }
        }
        return true;
      } else {
        return false;
      }
    }
    function calcCFFSubroutineBias(subrs) {
      var bias;
      if (subrs.length < 1240) {
        bias = 107;
      } else if (subrs.length < 33900) {
        bias = 1131;
      } else {
        bias = 32768;
      }
      return bias;
    }
    function parseCFFIndex(data, start, conversionFn) {
      var offsets = [];
      var objects = [];
      var count = parse.getCard16(data, start);
      var objectOffset;
      var endOffset;
      if (count !== 0) {
        var offsetSize = parse.getByte(data, start + 2);
        objectOffset = start + (count + 1) * offsetSize + 2;
        var pos = start + 3;
        for (var i = 0;i < count + 1; i += 1) {
          offsets.push(parse.getOffset(data, pos, offsetSize));
          pos += offsetSize;
        }
        endOffset = objectOffset + offsets[count];
      } else {
        endOffset = start + 2;
      }
      for (var i$1 = 0;i$1 < offsets.length - 1; i$1 += 1) {
        var value = parse.getBytes(data, objectOffset + offsets[i$1], objectOffset + offsets[i$1 + 1]);
        if (conversionFn) {
          value = conversionFn(value);
        }
        objects.push(value);
      }
      return { objects, startOffset: start, endOffset };
    }
    function parseCFFIndexLowMemory(data, start) {
      var offsets = [];
      var count = parse.getCard16(data, start);
      var objectOffset;
      var endOffset;
      if (count !== 0) {
        var offsetSize = parse.getByte(data, start + 2);
        objectOffset = start + (count + 1) * offsetSize + 2;
        var pos = start + 3;
        for (var i = 0;i < count + 1; i += 1) {
          offsets.push(parse.getOffset(data, pos, offsetSize));
          pos += offsetSize;
        }
        endOffset = objectOffset + offsets[count];
      } else {
        endOffset = start + 2;
      }
      return { offsets, startOffset: start, endOffset };
    }
    function getCffIndexObject(i, offsets, data, start, conversionFn) {
      var count = parse.getCard16(data, start);
      var objectOffset = 0;
      if (count !== 0) {
        var offsetSize = parse.getByte(data, start + 2);
        objectOffset = start + (count + 1) * offsetSize + 2;
      }
      var value = parse.getBytes(data, objectOffset + offsets[i], objectOffset + offsets[i + 1]);
      if (conversionFn) {
        value = conversionFn(value);
      }
      return value;
    }
    function parseFloatOperand(parser) {
      var s = "";
      var eof = 15;
      var lookup = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "E", "E-", null, "-"];
      while (true) {
        var b = parser.parseByte();
        var n1 = b >> 4;
        var n2 = b & 15;
        if (n1 === eof) {
          break;
        }
        s += lookup[n1];
        if (n2 === eof) {
          break;
        }
        s += lookup[n2];
      }
      return parseFloat(s);
    }
    function parseOperand(parser, b0) {
      var b1;
      var b2;
      var b3;
      var b4;
      if (b0 === 28) {
        b1 = parser.parseByte();
        b2 = parser.parseByte();
        return b1 << 8 | b2;
      }
      if (b0 === 29) {
        b1 = parser.parseByte();
        b2 = parser.parseByte();
        b3 = parser.parseByte();
        b4 = parser.parseByte();
        return b1 << 24 | b2 << 16 | b3 << 8 | b4;
      }
      if (b0 === 30) {
        return parseFloatOperand(parser);
      }
      if (b0 >= 32 && b0 <= 246) {
        return b0 - 139;
      }
      if (b0 >= 247 && b0 <= 250) {
        b1 = parser.parseByte();
        return (b0 - 247) * 256 + b1 + 108;
      }
      if (b0 >= 251 && b0 <= 254) {
        b1 = parser.parseByte();
        return -(b0 - 251) * 256 - b1 - 108;
      }
      throw new Error("Invalid b0 " + b0);
    }
    function entriesToObject(entries) {
      var o = {};
      for (var i = 0;i < entries.length; i += 1) {
        var key = entries[i][0];
        var values = entries[i][1];
        var value = undefined;
        if (values.length === 1) {
          value = values[0];
        } else {
          value = values;
        }
        if (o.hasOwnProperty(key) && !isNaN(o[key])) {
          throw new Error("Object " + o + " already has key " + key);
        }
        o[key] = value;
      }
      return o;
    }
    function parseCFFDict(data, start, size) {
      start = start !== undefined ? start : 0;
      var parser = new parse.Parser(data, start);
      var entries = [];
      var operands = [];
      size = size !== undefined ? size : data.length;
      while (parser.relativeOffset < size) {
        var op = parser.parseByte();
        if (op <= 21) {
          if (op === 12) {
            op = 1200 + parser.parseByte();
          }
          entries.push([op, operands]);
          operands = [];
        } else {
          operands.push(parseOperand(parser, op));
        }
      }
      return entriesToObject(entries);
    }
    function getCFFString(strings, index) {
      if (index <= 390) {
        index = cffStandardStrings[index];
      } else {
        index = strings[index - 391];
      }
      return index;
    }
    function interpretDict(dict, meta, strings) {
      var newDict = {};
      var value;
      for (var i = 0;i < meta.length; i += 1) {
        var m = meta[i];
        if (Array.isArray(m.type)) {
          var values = [];
          values.length = m.type.length;
          for (var j = 0;j < m.type.length; j++) {
            value = dict[m.op] !== undefined ? dict[m.op][j] : undefined;
            if (value === undefined) {
              value = m.value !== undefined && m.value[j] !== undefined ? m.value[j] : null;
            }
            if (m.type[j] === "SID") {
              value = getCFFString(strings, value);
            }
            values[j] = value;
          }
          newDict[m.name] = values;
        } else {
          value = dict[m.op];
          if (value === undefined) {
            value = m.value !== undefined ? m.value : null;
          }
          if (m.type === "SID") {
            value = getCFFString(strings, value);
          }
          newDict[m.name] = value;
        }
      }
      return newDict;
    }
    function parseCFFHeader(data, start) {
      var header = {};
      header.formatMajor = parse.getCard8(data, start);
      header.formatMinor = parse.getCard8(data, start + 1);
      header.size = parse.getCard8(data, start + 2);
      header.offsetSize = parse.getCard8(data, start + 3);
      header.startOffset = start;
      header.endOffset = start + 4;
      return header;
    }
    var TOP_DICT_META = [
      { name: "version", op: 0, type: "SID" },
      { name: "notice", op: 1, type: "SID" },
      { name: "copyright", op: 1200, type: "SID" },
      { name: "fullName", op: 2, type: "SID" },
      { name: "familyName", op: 3, type: "SID" },
      { name: "weight", op: 4, type: "SID" },
      { name: "isFixedPitch", op: 1201, type: "number", value: 0 },
      { name: "italicAngle", op: 1202, type: "number", value: 0 },
      { name: "underlinePosition", op: 1203, type: "number", value: -100 },
      { name: "underlineThickness", op: 1204, type: "number", value: 50 },
      { name: "paintType", op: 1205, type: "number", value: 0 },
      { name: "charstringType", op: 1206, type: "number", value: 2 },
      {
        name: "fontMatrix",
        op: 1207,
        type: ["real", "real", "real", "real", "real", "real"],
        value: [0.001, 0, 0, 0.001, 0, 0]
      },
      { name: "uniqueId", op: 13, type: "number" },
      { name: "fontBBox", op: 5, type: ["number", "number", "number", "number"], value: [0, 0, 0, 0] },
      { name: "strokeWidth", op: 1208, type: "number", value: 0 },
      { name: "xuid", op: 14, type: [], value: null },
      { name: "charset", op: 15, type: "offset", value: 0 },
      { name: "encoding", op: 16, type: "offset", value: 0 },
      { name: "charStrings", op: 17, type: "offset", value: 0 },
      { name: "private", op: 18, type: ["number", "offset"], value: [0, 0] },
      { name: "ros", op: 1230, type: ["SID", "SID", "number"] },
      { name: "cidFontVersion", op: 1231, type: "number", value: 0 },
      { name: "cidFontRevision", op: 1232, type: "number", value: 0 },
      { name: "cidFontType", op: 1233, type: "number", value: 0 },
      { name: "cidCount", op: 1234, type: "number", value: 8720 },
      { name: "uidBase", op: 1235, type: "number" },
      { name: "fdArray", op: 1236, type: "offset" },
      { name: "fdSelect", op: 1237, type: "offset" },
      { name: "fontName", op: 1238, type: "SID" }
    ];
    var PRIVATE_DICT_META = [
      { name: "subrs", op: 19, type: "offset", value: 0 },
      { name: "defaultWidthX", op: 20, type: "number", value: 0 },
      { name: "nominalWidthX", op: 21, type: "number", value: 0 }
    ];
    function parseCFFTopDict(data, strings) {
      var dict = parseCFFDict(data, 0, data.byteLength);
      return interpretDict(dict, TOP_DICT_META, strings);
    }
    function parseCFFPrivateDict(data, start, size, strings) {
      var dict = parseCFFDict(data, start, size);
      return interpretDict(dict, PRIVATE_DICT_META, strings);
    }
    function gatherCFFTopDicts(data, start, cffIndex, strings) {
      var topDictArray = [];
      for (var iTopDict = 0;iTopDict < cffIndex.length; iTopDict += 1) {
        var topDictData = new DataView(new Uint8Array(cffIndex[iTopDict]).buffer);
        var topDict = parseCFFTopDict(topDictData, strings);
        topDict._subrs = [];
        topDict._subrsBias = 0;
        topDict._defaultWidthX = 0;
        topDict._nominalWidthX = 0;
        var privateSize = topDict.private[0];
        var privateOffset = topDict.private[1];
        if (privateSize !== 0 && privateOffset !== 0) {
          var privateDict = parseCFFPrivateDict(data, privateOffset + start, privateSize, strings);
          topDict._defaultWidthX = privateDict.defaultWidthX;
          topDict._nominalWidthX = privateDict.nominalWidthX;
          if (privateDict.subrs !== 0) {
            var subrOffset = privateOffset + privateDict.subrs;
            var subrIndex = parseCFFIndex(data, subrOffset + start);
            topDict._subrs = subrIndex.objects;
            topDict._subrsBias = calcCFFSubroutineBias(topDict._subrs);
          }
          topDict._privateDict = privateDict;
        }
        topDictArray.push(topDict);
      }
      return topDictArray;
    }
    function parseCFFCharset(data, start, nGlyphs, strings) {
      var sid;
      var count;
      var parser = new parse.Parser(data, start);
      nGlyphs -= 1;
      var charset = [".notdef"];
      var format = parser.parseCard8();
      if (format === 0) {
        for (var i = 0;i < nGlyphs; i += 1) {
          sid = parser.parseSID();
          charset.push(getCFFString(strings, sid));
        }
      } else if (format === 1) {
        while (charset.length <= nGlyphs) {
          sid = parser.parseSID();
          count = parser.parseCard8();
          for (var i$1 = 0;i$1 <= count; i$1 += 1) {
            charset.push(getCFFString(strings, sid));
            sid += 1;
          }
        }
      } else if (format === 2) {
        while (charset.length <= nGlyphs) {
          sid = parser.parseSID();
          count = parser.parseCard16();
          for (var i$2 = 0;i$2 <= count; i$2 += 1) {
            charset.push(getCFFString(strings, sid));
            sid += 1;
          }
        }
      } else {
        throw new Error("Unknown charset format " + format);
      }
      return charset;
    }
    function parseCFFEncoding(data, start, charset) {
      var code;
      var enc = {};
      var parser = new parse.Parser(data, start);
      var format = parser.parseCard8();
      if (format === 0) {
        var nCodes = parser.parseCard8();
        for (var i = 0;i < nCodes; i += 1) {
          code = parser.parseCard8();
          enc[code] = i;
        }
      } else if (format === 1) {
        var nRanges = parser.parseCard8();
        code = 1;
        for (var i$1 = 0;i$1 < nRanges; i$1 += 1) {
          var first = parser.parseCard8();
          var nLeft = parser.parseCard8();
          for (var j = first;j <= first + nLeft; j += 1) {
            enc[j] = code;
            code += 1;
          }
        }
      } else {
        throw new Error("Unknown encoding format " + format);
      }
      return new CffEncoding(enc, charset);
    }
    function parseCFFCharstring(font, glyph, code) {
      var c1x;
      var c1y;
      var c2x;
      var c2y;
      var p = new Path;
      var stack = [];
      var nStems = 0;
      var haveWidth = false;
      var open = false;
      var x = 0;
      var y = 0;
      var subrs;
      var subrsBias;
      var defaultWidthX;
      var nominalWidthX;
      if (font.isCIDFont) {
        var fdIndex = font.tables.cff.topDict._fdSelect[glyph.index];
        var fdDict = font.tables.cff.topDict._fdArray[fdIndex];
        subrs = fdDict._subrs;
        subrsBias = fdDict._subrsBias;
        defaultWidthX = fdDict._defaultWidthX;
        nominalWidthX = fdDict._nominalWidthX;
      } else {
        subrs = font.tables.cff.topDict._subrs;
        subrsBias = font.tables.cff.topDict._subrsBias;
        defaultWidthX = font.tables.cff.topDict._defaultWidthX;
        nominalWidthX = font.tables.cff.topDict._nominalWidthX;
      }
      var width = defaultWidthX;
      function newContour(x, y) {
        if (open) {
          p.closePath();
        }
        p.moveTo(x, y);
        open = true;
      }
      function parseStems() {
        var hasWidthArg;
        hasWidthArg = stack.length % 2 !== 0;
        if (hasWidthArg && !haveWidth) {
          width = stack.shift() + nominalWidthX;
        }
        nStems += stack.length >> 1;
        stack.length = 0;
        haveWidth = true;
      }
      function parse(code) {
        var b1;
        var b2;
        var b3;
        var b4;
        var codeIndex;
        var subrCode;
        var jpx;
        var jpy;
        var c3x;
        var c3y;
        var c4x;
        var c4y;
        var i = 0;
        while (i < code.length) {
          var v = code[i];
          i += 1;
          switch (v) {
            case 1:
              parseStems();
              break;
            case 3:
              parseStems();
              break;
            case 4:
              if (stack.length > 1 && !haveWidth) {
                width = stack.shift() + nominalWidthX;
                haveWidth = true;
              }
              y += stack.pop();
              newContour(x, y);
              break;
            case 5:
              while (stack.length > 0) {
                x += stack.shift();
                y += stack.shift();
                p.lineTo(x, y);
              }
              break;
            case 6:
              while (stack.length > 0) {
                x += stack.shift();
                p.lineTo(x, y);
                if (stack.length === 0) {
                  break;
                }
                y += stack.shift();
                p.lineTo(x, y);
              }
              break;
            case 7:
              while (stack.length > 0) {
                y += stack.shift();
                p.lineTo(x, y);
                if (stack.length === 0) {
                  break;
                }
                x += stack.shift();
                p.lineTo(x, y);
              }
              break;
            case 8:
              while (stack.length > 0) {
                c1x = x + stack.shift();
                c1y = y + stack.shift();
                c2x = c1x + stack.shift();
                c2y = c1y + stack.shift();
                x = c2x + stack.shift();
                y = c2y + stack.shift();
                p.curveTo(c1x, c1y, c2x, c2y, x, y);
              }
              break;
            case 10:
              codeIndex = stack.pop() + subrsBias;
              subrCode = subrs[codeIndex];
              if (subrCode) {
                parse(subrCode);
              }
              break;
            case 11:
              return;
            case 12:
              v = code[i];
              i += 1;
              switch (v) {
                case 35:
                  c1x = x + stack.shift();
                  c1y = y + stack.shift();
                  c2x = c1x + stack.shift();
                  c2y = c1y + stack.shift();
                  jpx = c2x + stack.shift();
                  jpy = c2y + stack.shift();
                  c3x = jpx + stack.shift();
                  c3y = jpy + stack.shift();
                  c4x = c3x + stack.shift();
                  c4y = c3y + stack.shift();
                  x = c4x + stack.shift();
                  y = c4y + stack.shift();
                  stack.shift();
                  p.curveTo(c1x, c1y, c2x, c2y, jpx, jpy);
                  p.curveTo(c3x, c3y, c4x, c4y, x, y);
                  break;
                case 34:
                  c1x = x + stack.shift();
                  c1y = y;
                  c2x = c1x + stack.shift();
                  c2y = c1y + stack.shift();
                  jpx = c2x + stack.shift();
                  jpy = c2y;
                  c3x = jpx + stack.shift();
                  c3y = c2y;
                  c4x = c3x + stack.shift();
                  c4y = y;
                  x = c4x + stack.shift();
                  p.curveTo(c1x, c1y, c2x, c2y, jpx, jpy);
                  p.curveTo(c3x, c3y, c4x, c4y, x, y);
                  break;
                case 36:
                  c1x = x + stack.shift();
                  c1y = y + stack.shift();
                  c2x = c1x + stack.shift();
                  c2y = c1y + stack.shift();
                  jpx = c2x + stack.shift();
                  jpy = c2y;
                  c3x = jpx + stack.shift();
                  c3y = c2y;
                  c4x = c3x + stack.shift();
                  c4y = c3y + stack.shift();
                  x = c4x + stack.shift();
                  p.curveTo(c1x, c1y, c2x, c2y, jpx, jpy);
                  p.curveTo(c3x, c3y, c4x, c4y, x, y);
                  break;
                case 37:
                  c1x = x + stack.shift();
                  c1y = y + stack.shift();
                  c2x = c1x + stack.shift();
                  c2y = c1y + stack.shift();
                  jpx = c2x + stack.shift();
                  jpy = c2y + stack.shift();
                  c3x = jpx + stack.shift();
                  c3y = jpy + stack.shift();
                  c4x = c3x + stack.shift();
                  c4y = c3y + stack.shift();
                  if (Math.abs(c4x - x) > Math.abs(c4y - y)) {
                    x = c4x + stack.shift();
                  } else {
                    y = c4y + stack.shift();
                  }
                  p.curveTo(c1x, c1y, c2x, c2y, jpx, jpy);
                  p.curveTo(c3x, c3y, c4x, c4y, x, y);
                  break;
                default:
                  console.log("Glyph " + glyph.index + ": unknown operator " + 1200 + v);
                  stack.length = 0;
              }
              break;
            case 14:
              if (stack.length > 0 && !haveWidth) {
                width = stack.shift() + nominalWidthX;
                haveWidth = true;
              }
              if (open) {
                p.closePath();
                open = false;
              }
              break;
            case 18:
              parseStems();
              break;
            case 19:
            case 20:
              parseStems();
              i += nStems + 7 >> 3;
              break;
            case 21:
              if (stack.length > 2 && !haveWidth) {
                width = stack.shift() + nominalWidthX;
                haveWidth = true;
              }
              y += stack.pop();
              x += stack.pop();
              newContour(x, y);
              break;
            case 22:
              if (stack.length > 1 && !haveWidth) {
                width = stack.shift() + nominalWidthX;
                haveWidth = true;
              }
              x += stack.pop();
              newContour(x, y);
              break;
            case 23:
              parseStems();
              break;
            case 24:
              while (stack.length > 2) {
                c1x = x + stack.shift();
                c1y = y + stack.shift();
                c2x = c1x + stack.shift();
                c2y = c1y + stack.shift();
                x = c2x + stack.shift();
                y = c2y + stack.shift();
                p.curveTo(c1x, c1y, c2x, c2y, x, y);
              }
              x += stack.shift();
              y += stack.shift();
              p.lineTo(x, y);
              break;
            case 25:
              while (stack.length > 6) {
                x += stack.shift();
                y += stack.shift();
                p.lineTo(x, y);
              }
              c1x = x + stack.shift();
              c1y = y + stack.shift();
              c2x = c1x + stack.shift();
              c2y = c1y + stack.shift();
              x = c2x + stack.shift();
              y = c2y + stack.shift();
              p.curveTo(c1x, c1y, c2x, c2y, x, y);
              break;
            case 26:
              if (stack.length % 2) {
                x += stack.shift();
              }
              while (stack.length > 0) {
                c1x = x;
                c1y = y + stack.shift();
                c2x = c1x + stack.shift();
                c2y = c1y + stack.shift();
                x = c2x;
                y = c2y + stack.shift();
                p.curveTo(c1x, c1y, c2x, c2y, x, y);
              }
              break;
            case 27:
              if (stack.length % 2) {
                y += stack.shift();
              }
              while (stack.length > 0) {
                c1x = x + stack.shift();
                c1y = y;
                c2x = c1x + stack.shift();
                c2y = c1y + stack.shift();
                x = c2x + stack.shift();
                y = c2y;
                p.curveTo(c1x, c1y, c2x, c2y, x, y);
              }
              break;
            case 28:
              b1 = code[i];
              b2 = code[i + 1];
              stack.push((b1 << 24 | b2 << 16) >> 16);
              i += 2;
              break;
            case 29:
              codeIndex = stack.pop() + font.gsubrsBias;
              subrCode = font.gsubrs[codeIndex];
              if (subrCode) {
                parse(subrCode);
              }
              break;
            case 30:
              while (stack.length > 0) {
                c1x = x;
                c1y = y + stack.shift();
                c2x = c1x + stack.shift();
                c2y = c1y + stack.shift();
                x = c2x + stack.shift();
                y = c2y + (stack.length === 1 ? stack.shift() : 0);
                p.curveTo(c1x, c1y, c2x, c2y, x, y);
                if (stack.length === 0) {
                  break;
                }
                c1x = x + stack.shift();
                c1y = y;
                c2x = c1x + stack.shift();
                c2y = c1y + stack.shift();
                y = c2y + stack.shift();
                x = c2x + (stack.length === 1 ? stack.shift() : 0);
                p.curveTo(c1x, c1y, c2x, c2y, x, y);
              }
              break;
            case 31:
              while (stack.length > 0) {
                c1x = x + stack.shift();
                c1y = y;
                c2x = c1x + stack.shift();
                c2y = c1y + stack.shift();
                y = c2y + stack.shift();
                x = c2x + (stack.length === 1 ? stack.shift() : 0);
                p.curveTo(c1x, c1y, c2x, c2y, x, y);
                if (stack.length === 0) {
                  break;
                }
                c1x = x;
                c1y = y + stack.shift();
                c2x = c1x + stack.shift();
                c2y = c1y + stack.shift();
                x = c2x + stack.shift();
                y = c2y + (stack.length === 1 ? stack.shift() : 0);
                p.curveTo(c1x, c1y, c2x, c2y, x, y);
              }
              break;
            default:
              if (v < 32) {
                console.log("Glyph " + glyph.index + ": unknown operator " + v);
              } else if (v < 247) {
                stack.push(v - 139);
              } else if (v < 251) {
                b1 = code[i];
                i += 1;
                stack.push((v - 247) * 256 + b1 + 108);
              } else if (v < 255) {
                b1 = code[i];
                i += 1;
                stack.push(-(v - 251) * 256 - b1 - 108);
              } else {
                b1 = code[i];
                b2 = code[i + 1];
                b3 = code[i + 2];
                b4 = code[i + 3];
                i += 4;
                stack.push((b1 << 24 | b2 << 16 | b3 << 8 | b4) / 65536);
              }
          }
        }
      }
      parse(code);
      glyph.advanceWidth = width;
      return p;
    }
    function parseCFFFDSelect(data, start, nGlyphs, fdArrayCount) {
      var fdSelect = [];
      var fdIndex;
      var parser = new parse.Parser(data, start);
      var format = parser.parseCard8();
      if (format === 0) {
        for (var iGid = 0;iGid < nGlyphs; iGid++) {
          fdIndex = parser.parseCard8();
          if (fdIndex >= fdArrayCount) {
            throw new Error("CFF table CID Font FDSelect has bad FD index value " + fdIndex + " (FD count " + fdArrayCount + ")");
          }
          fdSelect.push(fdIndex);
        }
      } else if (format === 3) {
        var nRanges = parser.parseCard16();
        var first = parser.parseCard16();
        if (first !== 0) {
          throw new Error("CFF Table CID Font FDSelect format 3 range has bad initial GID " + first);
        }
        var next;
        for (var iRange = 0;iRange < nRanges; iRange++) {
          fdIndex = parser.parseCard8();
          next = parser.parseCard16();
          if (fdIndex >= fdArrayCount) {
            throw new Error("CFF table CID Font FDSelect has bad FD index value " + fdIndex + " (FD count " + fdArrayCount + ")");
          }
          if (next > nGlyphs) {
            throw new Error("CFF Table CID Font FDSelect format 3 range has bad GID " + next);
          }
          for (;first < next; first++) {
            fdSelect.push(fdIndex);
          }
          first = next;
        }
        if (next !== nGlyphs) {
          throw new Error("CFF Table CID Font FDSelect format 3 range has bad final GID " + next);
        }
      } else {
        throw new Error("CFF Table CID Font FDSelect table has unsupported format " + format);
      }
      return fdSelect;
    }
    function parseCFFTable(data, start, font, opt) {
      font.tables.cff = {};
      var header = parseCFFHeader(data, start);
      var nameIndex = parseCFFIndex(data, header.endOffset, parse.bytesToString);
      var topDictIndex = parseCFFIndex(data, nameIndex.endOffset);
      var stringIndex = parseCFFIndex(data, topDictIndex.endOffset, parse.bytesToString);
      var globalSubrIndex = parseCFFIndex(data, stringIndex.endOffset);
      font.gsubrs = globalSubrIndex.objects;
      font.gsubrsBias = calcCFFSubroutineBias(font.gsubrs);
      var topDictArray = gatherCFFTopDicts(data, start, topDictIndex.objects, stringIndex.objects);
      if (topDictArray.length !== 1) {
        throw new Error("CFF table has too many fonts in 'FontSet' - count of fonts NameIndex.length = " + topDictArray.length);
      }
      var topDict = topDictArray[0];
      font.tables.cff.topDict = topDict;
      if (topDict._privateDict) {
        font.defaultWidthX = topDict._privateDict.defaultWidthX;
        font.nominalWidthX = topDict._privateDict.nominalWidthX;
      }
      if (topDict.ros[0] !== undefined && topDict.ros[1] !== undefined) {
        font.isCIDFont = true;
      }
      if (font.isCIDFont) {
        var fdArrayOffset = topDict.fdArray;
        var fdSelectOffset = topDict.fdSelect;
        if (fdArrayOffset === 0 || fdSelectOffset === 0) {
          throw new Error("Font is marked as a CID font, but FDArray and/or FDSelect information is missing");
        }
        fdArrayOffset += start;
        var fdArrayIndex = parseCFFIndex(data, fdArrayOffset);
        var fdArray = gatherCFFTopDicts(data, start, fdArrayIndex.objects, stringIndex.objects);
        topDict._fdArray = fdArray;
        fdSelectOffset += start;
        topDict._fdSelect = parseCFFFDSelect(data, fdSelectOffset, font.numGlyphs, fdArray.length);
      }
      var privateDictOffset = start + topDict.private[1];
      var privateDict = parseCFFPrivateDict(data, privateDictOffset, topDict.private[0], stringIndex.objects);
      font.defaultWidthX = privateDict.defaultWidthX;
      font.nominalWidthX = privateDict.nominalWidthX;
      if (privateDict.subrs !== 0) {
        var subrOffset = privateDictOffset + privateDict.subrs;
        var subrIndex = parseCFFIndex(data, subrOffset);
        font.subrs = subrIndex.objects;
        font.subrsBias = calcCFFSubroutineBias(font.subrs);
      } else {
        font.subrs = [];
        font.subrsBias = 0;
      }
      var charStringsIndex;
      if (opt.lowMemory) {
        charStringsIndex = parseCFFIndexLowMemory(data, start + topDict.charStrings);
        font.nGlyphs = charStringsIndex.offsets.length;
      } else {
        charStringsIndex = parseCFFIndex(data, start + topDict.charStrings);
        font.nGlyphs = charStringsIndex.objects.length;
      }
      var charset = parseCFFCharset(data, start + topDict.charset, font.nGlyphs, stringIndex.objects);
      if (topDict.encoding === 0) {
        font.cffEncoding = new CffEncoding(cffStandardEncoding, charset);
      } else if (topDict.encoding === 1) {
        font.cffEncoding = new CffEncoding(cffExpertEncoding, charset);
      } else {
        font.cffEncoding = parseCFFEncoding(data, start + topDict.encoding, charset);
      }
      font.encoding = font.encoding || font.cffEncoding;
      font.glyphs = new glyphset.GlyphSet(font);
      if (opt.lowMemory) {
        font._push = function(i) {
          var charString = getCffIndexObject(i, charStringsIndex.offsets, data, start + topDict.charStrings);
          font.glyphs.push(i, glyphset.cffGlyphLoader(font, i, parseCFFCharstring, charString));
        };
      } else {
        for (var i = 0;i < font.nGlyphs; i += 1) {
          var charString = charStringsIndex.objects[i];
          font.glyphs.push(i, glyphset.cffGlyphLoader(font, i, parseCFFCharstring, charString));
        }
      }
    }
    function encodeString(s, strings) {
      var sid;
      var i = cffStandardStrings.indexOf(s);
      if (i >= 0) {
        sid = i;
      }
      i = strings.indexOf(s);
      if (i >= 0) {
        sid = i + cffStandardStrings.length;
      } else {
        sid = cffStandardStrings.length + strings.length;
        strings.push(s);
      }
      return sid;
    }
    function makeHeader() {
      return new table.Record("Header", [
        { name: "major", type: "Card8", value: 1 },
        { name: "minor", type: "Card8", value: 0 },
        { name: "hdrSize", type: "Card8", value: 4 },
        { name: "major", type: "Card8", value: 1 }
      ]);
    }
    function makeNameIndex(fontNames) {
      var t = new table.Record("Name INDEX", [
        { name: "names", type: "INDEX", value: [] }
      ]);
      t.names = [];
      for (var i = 0;i < fontNames.length; i += 1) {
        t.names.push({ name: "name_" + i, type: "NAME", value: fontNames[i] });
      }
      return t;
    }
    function makeDict(meta, attrs, strings) {
      var m = {};
      for (var i = 0;i < meta.length; i += 1) {
        var entry = meta[i];
        var value = attrs[entry.name];
        if (value !== undefined && !equals(value, entry.value)) {
          if (entry.type === "SID") {
            value = encodeString(value, strings);
          }
          m[entry.op] = { name: entry.name, type: entry.type, value };
        }
      }
      return m;
    }
    function makeTopDict(attrs, strings) {
      var t = new table.Record("Top DICT", [
        { name: "dict", type: "DICT", value: {} }
      ]);
      t.dict = makeDict(TOP_DICT_META, attrs, strings);
      return t;
    }
    function makeTopDictIndex(topDict) {
      var t = new table.Record("Top DICT INDEX", [
        { name: "topDicts", type: "INDEX", value: [] }
      ]);
      t.topDicts = [{ name: "topDict_0", type: "TABLE", value: topDict }];
      return t;
    }
    function makeStringIndex(strings) {
      var t = new table.Record("String INDEX", [
        { name: "strings", type: "INDEX", value: [] }
      ]);
      t.strings = [];
      for (var i = 0;i < strings.length; i += 1) {
        t.strings.push({ name: "string_" + i, type: "STRING", value: strings[i] });
      }
      return t;
    }
    function makeGlobalSubrIndex() {
      return new table.Record("Global Subr INDEX", [
        { name: "subrs", type: "INDEX", value: [] }
      ]);
    }
    function makeCharsets(glyphNames, strings) {
      var t = new table.Record("Charsets", [
        { name: "format", type: "Card8", value: 0 }
      ]);
      for (var i = 0;i < glyphNames.length; i += 1) {
        var glyphName = glyphNames[i];
        var glyphSID = encodeString(glyphName, strings);
        t.fields.push({ name: "glyph_" + i, type: "SID", value: glyphSID });
      }
      return t;
    }
    function glyphToOps(glyph) {
      var ops = [];
      var path = glyph.path;
      ops.push({ name: "width", type: "NUMBER", value: glyph.advanceWidth });
      var x = 0;
      var y = 0;
      for (var i = 0;i < path.commands.length; i += 1) {
        var dx = undefined;
        var dy = undefined;
        var cmd = path.commands[i];
        if (cmd.type === "Q") {
          var _13 = 1 / 3;
          var _23 = 2 / 3;
          cmd = {
            type: "C",
            x: cmd.x,
            y: cmd.y,
            x1: Math.round(_13 * x + _23 * cmd.x1),
            y1: Math.round(_13 * y + _23 * cmd.y1),
            x2: Math.round(_13 * cmd.x + _23 * cmd.x1),
            y2: Math.round(_13 * cmd.y + _23 * cmd.y1)
          };
        }
        if (cmd.type === "M") {
          dx = Math.round(cmd.x - x);
          dy = Math.round(cmd.y - y);
          ops.push({ name: "dx", type: "NUMBER", value: dx });
          ops.push({ name: "dy", type: "NUMBER", value: dy });
          ops.push({ name: "rmoveto", type: "OP", value: 21 });
          x = Math.round(cmd.x);
          y = Math.round(cmd.y);
        } else if (cmd.type === "L") {
          dx = Math.round(cmd.x - x);
          dy = Math.round(cmd.y - y);
          ops.push({ name: "dx", type: "NUMBER", value: dx });
          ops.push({ name: "dy", type: "NUMBER", value: dy });
          ops.push({ name: "rlineto", type: "OP", value: 5 });
          x = Math.round(cmd.x);
          y = Math.round(cmd.y);
        } else if (cmd.type === "C") {
          var dx1 = Math.round(cmd.x1 - x);
          var dy1 = Math.round(cmd.y1 - y);
          var dx2 = Math.round(cmd.x2 - cmd.x1);
          var dy2 = Math.round(cmd.y2 - cmd.y1);
          dx = Math.round(cmd.x - cmd.x2);
          dy = Math.round(cmd.y - cmd.y2);
          ops.push({ name: "dx1", type: "NUMBER", value: dx1 });
          ops.push({ name: "dy1", type: "NUMBER", value: dy1 });
          ops.push({ name: "dx2", type: "NUMBER", value: dx2 });
          ops.push({ name: "dy2", type: "NUMBER", value: dy2 });
          ops.push({ name: "dx", type: "NUMBER", value: dx });
          ops.push({ name: "dy", type: "NUMBER", value: dy });
          ops.push({ name: "rrcurveto", type: "OP", value: 8 });
          x = Math.round(cmd.x);
          y = Math.round(cmd.y);
        }
      }
      ops.push({ name: "endchar", type: "OP", value: 14 });
      return ops;
    }
    function makeCharStringsIndex(glyphs) {
      var t = new table.Record("CharStrings INDEX", [
        { name: "charStrings", type: "INDEX", value: [] }
      ]);
      for (var i = 0;i < glyphs.length; i += 1) {
        var glyph = glyphs.get(i);
        var ops = glyphToOps(glyph);
        t.charStrings.push({ name: glyph.name, type: "CHARSTRING", value: ops });
      }
      return t;
    }
    function makePrivateDict(attrs, strings) {
      var t = new table.Record("Private DICT", [
        { name: "dict", type: "DICT", value: {} }
      ]);
      t.dict = makeDict(PRIVATE_DICT_META, attrs, strings);
      return t;
    }
    function makeCFFTable(glyphs, options) {
      var t = new table.Table("CFF ", [
        { name: "header", type: "RECORD" },
        { name: "nameIndex", type: "RECORD" },
        { name: "topDictIndex", type: "RECORD" },
        { name: "stringIndex", type: "RECORD" },
        { name: "globalSubrIndex", type: "RECORD" },
        { name: "charsets", type: "RECORD" },
        { name: "charStringsIndex", type: "RECORD" },
        { name: "privateDict", type: "RECORD" }
      ]);
      var fontScale = 1 / options.unitsPerEm;
      var attrs = {
        version: options.version,
        fullName: options.fullName,
        familyName: options.familyName,
        weight: options.weightName,
        fontBBox: options.fontBBox || [0, 0, 0, 0],
        fontMatrix: [fontScale, 0, 0, fontScale, 0, 0],
        charset: 999,
        encoding: 0,
        charStrings: 999,
        private: [0, 999]
      };
      var privateAttrs = {};
      var glyphNames = [];
      var glyph;
      for (var i = 1;i < glyphs.length; i += 1) {
        glyph = glyphs.get(i);
        glyphNames.push(glyph.name);
      }
      var strings = [];
      t.header = makeHeader();
      t.nameIndex = makeNameIndex([options.postScriptName]);
      var topDict = makeTopDict(attrs, strings);
      t.topDictIndex = makeTopDictIndex(topDict);
      t.globalSubrIndex = makeGlobalSubrIndex();
      t.charsets = makeCharsets(glyphNames, strings);
      t.charStringsIndex = makeCharStringsIndex(glyphs);
      t.privateDict = makePrivateDict(privateAttrs, strings);
      t.stringIndex = makeStringIndex(strings);
      var startOffset = t.header.sizeOf() + t.nameIndex.sizeOf() + t.topDictIndex.sizeOf() + t.stringIndex.sizeOf() + t.globalSubrIndex.sizeOf();
      attrs.charset = startOffset;
      attrs.encoding = 0;
      attrs.charStrings = attrs.charset + t.charsets.sizeOf();
      attrs.private[1] = attrs.charStrings + t.charStringsIndex.sizeOf();
      topDict = makeTopDict(attrs, strings);
      t.topDictIndex = makeTopDictIndex(topDict);
      return t;
    }
    var cff = { parse: parseCFFTable, make: makeCFFTable };
    function parseHeadTable(data, start) {
      var head = {};
      var p = new parse.Parser(data, start);
      head.version = p.parseVersion();
      head.fontRevision = Math.round(p.parseFixed() * 1000) / 1000;
      head.checkSumAdjustment = p.parseULong();
      head.magicNumber = p.parseULong();
      check.argument(head.magicNumber === 1594834165, "Font header has wrong magic number.");
      head.flags = p.parseUShort();
      head.unitsPerEm = p.parseUShort();
      head.created = p.parseLongDateTime();
      head.modified = p.parseLongDateTime();
      head.xMin = p.parseShort();
      head.yMin = p.parseShort();
      head.xMax = p.parseShort();
      head.yMax = p.parseShort();
      head.macStyle = p.parseUShort();
      head.lowestRecPPEM = p.parseUShort();
      head.fontDirectionHint = p.parseShort();
      head.indexToLocFormat = p.parseShort();
      head.glyphDataFormat = p.parseShort();
      return head;
    }
    function makeHeadTable(options) {
      var timestamp = Math.round(new Date().getTime() / 1000) + 2082844800;
      var createdTimestamp = timestamp;
      if (options.createdTimestamp) {
        createdTimestamp = options.createdTimestamp + 2082844800;
      }
      return new table.Table("head", [
        { name: "version", type: "FIXED", value: 65536 },
        { name: "fontRevision", type: "FIXED", value: 65536 },
        { name: "checkSumAdjustment", type: "ULONG", value: 0 },
        { name: "magicNumber", type: "ULONG", value: 1594834165 },
        { name: "flags", type: "USHORT", value: 0 },
        { name: "unitsPerEm", type: "USHORT", value: 1000 },
        { name: "created", type: "LONGDATETIME", value: createdTimestamp },
        { name: "modified", type: "LONGDATETIME", value: timestamp },
        { name: "xMin", type: "SHORT", value: 0 },
        { name: "yMin", type: "SHORT", value: 0 },
        { name: "xMax", type: "SHORT", value: 0 },
        { name: "yMax", type: "SHORT", value: 0 },
        { name: "macStyle", type: "USHORT", value: 0 },
        { name: "lowestRecPPEM", type: "USHORT", value: 0 },
        { name: "fontDirectionHint", type: "SHORT", value: 2 },
        { name: "indexToLocFormat", type: "SHORT", value: 0 },
        { name: "glyphDataFormat", type: "SHORT", value: 0 }
      ], options);
    }
    var head = { parse: parseHeadTable, make: makeHeadTable };
    function parseHheaTable(data, start) {
      var hhea = {};
      var p = new parse.Parser(data, start);
      hhea.version = p.parseVersion();
      hhea.ascender = p.parseShort();
      hhea.descender = p.parseShort();
      hhea.lineGap = p.parseShort();
      hhea.advanceWidthMax = p.parseUShort();
      hhea.minLeftSideBearing = p.parseShort();
      hhea.minRightSideBearing = p.parseShort();
      hhea.xMaxExtent = p.parseShort();
      hhea.caretSlopeRise = p.parseShort();
      hhea.caretSlopeRun = p.parseShort();
      hhea.caretOffset = p.parseShort();
      p.relativeOffset += 8;
      hhea.metricDataFormat = p.parseShort();
      hhea.numberOfHMetrics = p.parseUShort();
      return hhea;
    }
    function makeHheaTable(options) {
      return new table.Table("hhea", [
        { name: "version", type: "FIXED", value: 65536 },
        { name: "ascender", type: "FWORD", value: 0 },
        { name: "descender", type: "FWORD", value: 0 },
        { name: "lineGap", type: "FWORD", value: 0 },
        { name: "advanceWidthMax", type: "UFWORD", value: 0 },
        { name: "minLeftSideBearing", type: "FWORD", value: 0 },
        { name: "minRightSideBearing", type: "FWORD", value: 0 },
        { name: "xMaxExtent", type: "FWORD", value: 0 },
        { name: "caretSlopeRise", type: "SHORT", value: 1 },
        { name: "caretSlopeRun", type: "SHORT", value: 0 },
        { name: "caretOffset", type: "SHORT", value: 0 },
        { name: "reserved1", type: "SHORT", value: 0 },
        { name: "reserved2", type: "SHORT", value: 0 },
        { name: "reserved3", type: "SHORT", value: 0 },
        { name: "reserved4", type: "SHORT", value: 0 },
        { name: "metricDataFormat", type: "SHORT", value: 0 },
        { name: "numberOfHMetrics", type: "USHORT", value: 0 }
      ], options);
    }
    var hhea = { parse: parseHheaTable, make: makeHheaTable };
    function parseHmtxTableAll(data, start, numMetrics, numGlyphs, glyphs) {
      var advanceWidth;
      var leftSideBearing;
      var p = new parse.Parser(data, start);
      for (var i = 0;i < numGlyphs; i += 1) {
        if (i < numMetrics) {
          advanceWidth = p.parseUShort();
          leftSideBearing = p.parseShort();
        }
        var glyph = glyphs.get(i);
        glyph.advanceWidth = advanceWidth;
        glyph.leftSideBearing = leftSideBearing;
      }
    }
    function parseHmtxTableOnLowMemory(font, data, start, numMetrics, numGlyphs) {
      font._hmtxTableData = {};
      var advanceWidth;
      var leftSideBearing;
      var p = new parse.Parser(data, start);
      for (var i = 0;i < numGlyphs; i += 1) {
        if (i < numMetrics) {
          advanceWidth = p.parseUShort();
          leftSideBearing = p.parseShort();
        }
        font._hmtxTableData[i] = {
          advanceWidth,
          leftSideBearing
        };
      }
    }
    function parseHmtxTable(font, data, start, numMetrics, numGlyphs, glyphs, opt) {
      if (opt.lowMemory) {
        parseHmtxTableOnLowMemory(font, data, start, numMetrics, numGlyphs);
      } else {
        parseHmtxTableAll(data, start, numMetrics, numGlyphs, glyphs);
      }
    }
    function makeHmtxTable(glyphs) {
      var t = new table.Table("hmtx", []);
      for (var i = 0;i < glyphs.length; i += 1) {
        var glyph = glyphs.get(i);
        var advanceWidth = glyph.advanceWidth || 0;
        var leftSideBearing = glyph.leftSideBearing || 0;
        t.fields.push({ name: "advanceWidth_" + i, type: "USHORT", value: advanceWidth });
        t.fields.push({ name: "leftSideBearing_" + i, type: "SHORT", value: leftSideBearing });
      }
      return t;
    }
    var hmtx = { parse: parseHmtxTable, make: makeHmtxTable };
    function makeLtagTable(tags) {
      var result = new table.Table("ltag", [
        { name: "version", type: "ULONG", value: 1 },
        { name: "flags", type: "ULONG", value: 0 },
        { name: "numTags", type: "ULONG", value: tags.length }
      ]);
      var stringPool = "";
      var stringPoolOffset = 12 + tags.length * 4;
      for (var i = 0;i < tags.length; ++i) {
        var pos = stringPool.indexOf(tags[i]);
        if (pos < 0) {
          pos = stringPool.length;
          stringPool += tags[i];
        }
        result.fields.push({ name: "offset " + i, type: "USHORT", value: stringPoolOffset + pos });
        result.fields.push({ name: "length " + i, type: "USHORT", value: tags[i].length });
      }
      result.fields.push({ name: "stringPool", type: "CHARARRAY", value: stringPool });
      return result;
    }
    function parseLtagTable(data, start) {
      var p = new parse.Parser(data, start);
      var tableVersion = p.parseULong();
      check.argument(tableVersion === 1, "Unsupported ltag table version.");
      p.skip("uLong", 1);
      var numTags = p.parseULong();
      var tags = [];
      for (var i = 0;i < numTags; i++) {
        var tag = "";
        var offset = start + p.parseUShort();
        var length = p.parseUShort();
        for (var j = offset;j < offset + length; ++j) {
          tag += String.fromCharCode(data.getInt8(j));
        }
        tags.push(tag);
      }
      return tags;
    }
    var ltag = { make: makeLtagTable, parse: parseLtagTable };
    function parseMaxpTable(data, start) {
      var maxp = {};
      var p = new parse.Parser(data, start);
      maxp.version = p.parseVersion();
      maxp.numGlyphs = p.parseUShort();
      if (maxp.version === 1) {
        maxp.maxPoints = p.parseUShort();
        maxp.maxContours = p.parseUShort();
        maxp.maxCompositePoints = p.parseUShort();
        maxp.maxCompositeContours = p.parseUShort();
        maxp.maxZones = p.parseUShort();
        maxp.maxTwilightPoints = p.parseUShort();
        maxp.maxStorage = p.parseUShort();
        maxp.maxFunctionDefs = p.parseUShort();
        maxp.maxInstructionDefs = p.parseUShort();
        maxp.maxStackElements = p.parseUShort();
        maxp.maxSizeOfInstructions = p.parseUShort();
        maxp.maxComponentElements = p.parseUShort();
        maxp.maxComponentDepth = p.parseUShort();
      }
      return maxp;
    }
    function makeMaxpTable(numGlyphs) {
      return new table.Table("maxp", [
        { name: "version", type: "FIXED", value: 20480 },
        { name: "numGlyphs", type: "USHORT", value: numGlyphs }
      ]);
    }
    var maxp = { parse: parseMaxpTable, make: makeMaxpTable };
    var nameTableNames = [
      "copyright",
      "fontFamily",
      "fontSubfamily",
      "uniqueID",
      "fullName",
      "version",
      "postScriptName",
      "trademark",
      "manufacturer",
      "designer",
      "description",
      "manufacturerURL",
      "designerURL",
      "license",
      "licenseURL",
      "reserved",
      "preferredFamily",
      "preferredSubfamily",
      "compatibleFullName",
      "sampleText",
      "postScriptFindFontName",
      "wwsFamily",
      "wwsSubfamily"
    ];
    var macLanguages = {
      0: "en",
      1: "fr",
      2: "de",
      3: "it",
      4: "nl",
      5: "sv",
      6: "es",
      7: "da",
      8: "pt",
      9: "no",
      10: "he",
      11: "ja",
      12: "ar",
      13: "fi",
      14: "el",
      15: "is",
      16: "mt",
      17: "tr",
      18: "hr",
      19: "zh-Hant",
      20: "ur",
      21: "hi",
      22: "th",
      23: "ko",
      24: "lt",
      25: "pl",
      26: "hu",
      27: "es",
      28: "lv",
      29: "se",
      30: "fo",
      31: "fa",
      32: "ru",
      33: "zh",
      34: "nl-BE",
      35: "ga",
      36: "sq",
      37: "ro",
      38: "cz",
      39: "sk",
      40: "si",
      41: "yi",
      42: "sr",
      43: "mk",
      44: "bg",
      45: "uk",
      46: "be",
      47: "uz",
      48: "kk",
      49: "az-Cyrl",
      50: "az-Arab",
      51: "hy",
      52: "ka",
      53: "mo",
      54: "ky",
      55: "tg",
      56: "tk",
      57: "mn-CN",
      58: "mn",
      59: "ps",
      60: "ks",
      61: "ku",
      62: "sd",
      63: "bo",
      64: "ne",
      65: "sa",
      66: "mr",
      67: "bn",
      68: "as",
      69: "gu",
      70: "pa",
      71: "or",
      72: "ml",
      73: "kn",
      74: "ta",
      75: "te",
      76: "si",
      77: "my",
      78: "km",
      79: "lo",
      80: "vi",
      81: "id",
      82: "tl",
      83: "ms",
      84: "ms-Arab",
      85: "am",
      86: "ti",
      87: "om",
      88: "so",
      89: "sw",
      90: "rw",
      91: "rn",
      92: "ny",
      93: "mg",
      94: "eo",
      128: "cy",
      129: "eu",
      130: "ca",
      131: "la",
      132: "qu",
      133: "gn",
      134: "ay",
      135: "tt",
      136: "ug",
      137: "dz",
      138: "jv",
      139: "su",
      140: "gl",
      141: "af",
      142: "br",
      143: "iu",
      144: "gd",
      145: "gv",
      146: "ga",
      147: "to",
      148: "el-polyton",
      149: "kl",
      150: "az",
      151: "nn"
    };
    var macLanguageToScript = {
      0: 0,
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
      6: 0,
      7: 0,
      8: 0,
      9: 0,
      10: 5,
      11: 1,
      12: 4,
      13: 0,
      14: 6,
      15: 0,
      16: 0,
      17: 0,
      18: 0,
      19: 2,
      20: 4,
      21: 9,
      22: 21,
      23: 3,
      24: 29,
      25: 29,
      26: 29,
      27: 29,
      28: 29,
      29: 0,
      30: 0,
      31: 4,
      32: 7,
      33: 25,
      34: 0,
      35: 0,
      36: 0,
      37: 0,
      38: 29,
      39: 29,
      40: 0,
      41: 5,
      42: 7,
      43: 7,
      44: 7,
      45: 7,
      46: 7,
      47: 7,
      48: 7,
      49: 7,
      50: 4,
      51: 24,
      52: 23,
      53: 7,
      54: 7,
      55: 7,
      56: 7,
      57: 27,
      58: 7,
      59: 4,
      60: 4,
      61: 4,
      62: 4,
      63: 26,
      64: 9,
      65: 9,
      66: 9,
      67: 13,
      68: 13,
      69: 11,
      70: 10,
      71: 12,
      72: 17,
      73: 16,
      74: 14,
      75: 15,
      76: 18,
      77: 19,
      78: 20,
      79: 22,
      80: 30,
      81: 0,
      82: 0,
      83: 0,
      84: 4,
      85: 28,
      86: 28,
      87: 28,
      88: 0,
      89: 0,
      90: 0,
      91: 0,
      92: 0,
      93: 0,
      94: 0,
      128: 0,
      129: 0,
      130: 0,
      131: 0,
      132: 0,
      133: 0,
      134: 0,
      135: 7,
      136: 4,
      137: 26,
      138: 0,
      139: 0,
      140: 0,
      141: 0,
      142: 0,
      143: 28,
      144: 0,
      145: 0,
      146: 0,
      147: 0,
      148: 6,
      149: 0,
      150: 0,
      151: 0
    };
    var windowsLanguages = {
      1078: "af",
      1052: "sq",
      1156: "gsw",
      1118: "am",
      5121: "ar-DZ",
      15361: "ar-BH",
      3073: "ar",
      2049: "ar-IQ",
      11265: "ar-JO",
      13313: "ar-KW",
      12289: "ar-LB",
      4097: "ar-LY",
      6145: "ary",
      8193: "ar-OM",
      16385: "ar-QA",
      1025: "ar-SA",
      10241: "ar-SY",
      7169: "aeb",
      14337: "ar-AE",
      9217: "ar-YE",
      1067: "hy",
      1101: "as",
      2092: "az-Cyrl",
      1068: "az",
      1133: "ba",
      1069: "eu",
      1059: "be",
      2117: "bn",
      1093: "bn-IN",
      8218: "bs-Cyrl",
      5146: "bs",
      1150: "br",
      1026: "bg",
      1027: "ca",
      3076: "zh-HK",
      5124: "zh-MO",
      2052: "zh",
      4100: "zh-SG",
      1028: "zh-TW",
      1155: "co",
      1050: "hr",
      4122: "hr-BA",
      1029: "cs",
      1030: "da",
      1164: "prs",
      1125: "dv",
      2067: "nl-BE",
      1043: "nl",
      3081: "en-AU",
      10249: "en-BZ",
      4105: "en-CA",
      9225: "en-029",
      16393: "en-IN",
      6153: "en-IE",
      8201: "en-JM",
      17417: "en-MY",
      5129: "en-NZ",
      13321: "en-PH",
      18441: "en-SG",
      7177: "en-ZA",
      11273: "en-TT",
      2057: "en-GB",
      1033: "en",
      12297: "en-ZW",
      1061: "et",
      1080: "fo",
      1124: "fil",
      1035: "fi",
      2060: "fr-BE",
      3084: "fr-CA",
      1036: "fr",
      5132: "fr-LU",
      6156: "fr-MC",
      4108: "fr-CH",
      1122: "fy",
      1110: "gl",
      1079: "ka",
      3079: "de-AT",
      1031: "de",
      5127: "de-LI",
      4103: "de-LU",
      2055: "de-CH",
      1032: "el",
      1135: "kl",
      1095: "gu",
      1128: "ha",
      1037: "he",
      1081: "hi",
      1038: "hu",
      1039: "is",
      1136: "ig",
      1057: "id",
      1117: "iu",
      2141: "iu-Latn",
      2108: "ga",
      1076: "xh",
      1077: "zu",
      1040: "it",
      2064: "it-CH",
      1041: "ja",
      1099: "kn",
      1087: "kk",
      1107: "km",
      1158: "quc",
      1159: "rw",
      1089: "sw",
      1111: "kok",
      1042: "ko",
      1088: "ky",
      1108: "lo",
      1062: "lv",
      1063: "lt",
      2094: "dsb",
      1134: "lb",
      1071: "mk",
      2110: "ms-BN",
      1086: "ms",
      1100: "ml",
      1082: "mt",
      1153: "mi",
      1146: "arn",
      1102: "mr",
      1148: "moh",
      1104: "mn",
      2128: "mn-CN",
      1121: "ne",
      1044: "nb",
      2068: "nn",
      1154: "oc",
      1096: "or",
      1123: "ps",
      1045: "pl",
      1046: "pt",
      2070: "pt-PT",
      1094: "pa",
      1131: "qu-BO",
      2155: "qu-EC",
      3179: "qu",
      1048: "ro",
      1047: "rm",
      1049: "ru",
      9275: "smn",
      4155: "smj-NO",
      5179: "smj",
      3131: "se-FI",
      1083: "se",
      2107: "se-SE",
      8251: "sms",
      6203: "sma-NO",
      7227: "sms",
      1103: "sa",
      7194: "sr-Cyrl-BA",
      3098: "sr",
      6170: "sr-Latn-BA",
      2074: "sr-Latn",
      1132: "nso",
      1074: "tn",
      1115: "si",
      1051: "sk",
      1060: "sl",
      11274: "es-AR",
      16394: "es-BO",
      13322: "es-CL",
      9226: "es-CO",
      5130: "es-CR",
      7178: "es-DO",
      12298: "es-EC",
      17418: "es-SV",
      4106: "es-GT",
      18442: "es-HN",
      2058: "es-MX",
      19466: "es-NI",
      6154: "es-PA",
      15370: "es-PY",
      10250: "es-PE",
      20490: "es-PR",
      3082: "es",
      1034: "es",
      21514: "es-US",
      14346: "es-UY",
      8202: "es-VE",
      2077: "sv-FI",
      1053: "sv",
      1114: "syr",
      1064: "tg",
      2143: "tzm",
      1097: "ta",
      1092: "tt",
      1098: "te",
      1054: "th",
      1105: "bo",
      1055: "tr",
      1090: "tk",
      1152: "ug",
      1058: "uk",
      1070: "hsb",
      1056: "ur",
      2115: "uz-Cyrl",
      1091: "uz",
      1066: "vi",
      1106: "cy",
      1160: "wo",
      1157: "sah",
      1144: "ii",
      1130: "yo"
    };
    function getLanguageCode(platformID, languageID, ltag) {
      switch (platformID) {
        case 0:
          if (languageID === 65535) {
            return "und";
          } else if (ltag) {
            return ltag[languageID];
          }
          break;
        case 1:
          return macLanguages[languageID];
        case 3:
          return windowsLanguages[languageID];
      }
      return;
    }
    var utf16 = "utf-16";
    var macScriptEncodings = {
      0: "macintosh",
      1: "x-mac-japanese",
      2: "x-mac-chinesetrad",
      3: "x-mac-korean",
      6: "x-mac-greek",
      7: "x-mac-cyrillic",
      9: "x-mac-devanagai",
      10: "x-mac-gurmukhi",
      11: "x-mac-gujarati",
      12: "x-mac-oriya",
      13: "x-mac-bengali",
      14: "x-mac-tamil",
      15: "x-mac-telugu",
      16: "x-mac-kannada",
      17: "x-mac-malayalam",
      18: "x-mac-sinhalese",
      19: "x-mac-burmese",
      20: "x-mac-khmer",
      21: "x-mac-thai",
      22: "x-mac-lao",
      23: "x-mac-georgian",
      24: "x-mac-armenian",
      25: "x-mac-chinesesimp",
      26: "x-mac-tibetan",
      27: "x-mac-mongolian",
      28: "x-mac-ethiopic",
      29: "x-mac-ce",
      30: "x-mac-vietnamese",
      31: "x-mac-extarabic"
    };
    var macLanguageEncodings = {
      15: "x-mac-icelandic",
      17: "x-mac-turkish",
      18: "x-mac-croatian",
      24: "x-mac-ce",
      25: "x-mac-ce",
      26: "x-mac-ce",
      27: "x-mac-ce",
      28: "x-mac-ce",
      30: "x-mac-icelandic",
      37: "x-mac-romanian",
      38: "x-mac-ce",
      39: "x-mac-ce",
      40: "x-mac-ce",
      143: "x-mac-inuit",
      146: "x-mac-gaelic"
    };
    function getEncoding(platformID, encodingID, languageID) {
      switch (platformID) {
        case 0:
          return utf16;
        case 1:
          return macLanguageEncodings[languageID] || macScriptEncodings[encodingID];
        case 3:
          if (encodingID === 1 || encodingID === 10) {
            return utf16;
          }
          break;
      }
      return;
    }
    function parseNameTable(data, start, ltag) {
      var name = {};
      var p = new parse.Parser(data, start);
      var format = p.parseUShort();
      var count = p.parseUShort();
      var stringOffset = p.offset + p.parseUShort();
      for (var i = 0;i < count; i++) {
        var platformID = p.parseUShort();
        var encodingID = p.parseUShort();
        var languageID = p.parseUShort();
        var nameID = p.parseUShort();
        var property = nameTableNames[nameID] || nameID;
        var byteLength = p.parseUShort();
        var offset = p.parseUShort();
        var language = getLanguageCode(platformID, languageID, ltag);
        var encoding = getEncoding(platformID, encodingID, languageID);
        if (encoding !== undefined && language !== undefined) {
          var text = undefined;
          if (encoding === utf16) {
            text = decode.UTF16(data, stringOffset + offset, byteLength);
          } else {
            text = decode.MACSTRING(data, stringOffset + offset, byteLength, encoding);
          }
          if (text) {
            var translations = name[property];
            if (translations === undefined) {
              translations = name[property] = {};
            }
            translations[language] = text;
          }
        }
      }
      var langTagCount = 0;
      if (format === 1) {
        langTagCount = p.parseUShort();
      }
      return name;
    }
    function reverseDict(dict) {
      var result = {};
      for (var key in dict) {
        result[dict[key]] = parseInt(key);
      }
      return result;
    }
    function makeNameRecord(platformID, encodingID, languageID, nameID, length, offset) {
      return new table.Record("NameRecord", [
        { name: "platformID", type: "USHORT", value: platformID },
        { name: "encodingID", type: "USHORT", value: encodingID },
        { name: "languageID", type: "USHORT", value: languageID },
        { name: "nameID", type: "USHORT", value: nameID },
        { name: "length", type: "USHORT", value: length },
        { name: "offset", type: "USHORT", value: offset }
      ]);
    }
    function findSubArray(needle, haystack) {
      var needleLength = needle.length;
      var limit = haystack.length - needleLength + 1;
      loop:
        for (var pos = 0;pos < limit; pos++) {
          for (;pos < limit; pos++) {
            for (var k = 0;k < needleLength; k++) {
              if (haystack[pos + k] !== needle[k]) {
                continue loop;
              }
            }
            return pos;
          }
        }
      return -1;
    }
    function addStringToPool(s, pool) {
      var offset = findSubArray(s, pool);
      if (offset < 0) {
        offset = pool.length;
        var i = 0;
        var len = s.length;
        for (;i < len; ++i) {
          pool.push(s[i]);
        }
      }
      return offset;
    }
    function makeNameTable(names, ltag) {
      var nameID;
      var nameIDs = [];
      var namesWithNumericKeys = {};
      var nameTableIds = reverseDict(nameTableNames);
      for (var key in names) {
        var id = nameTableIds[key];
        if (id === undefined) {
          id = key;
        }
        nameID = parseInt(id);
        if (isNaN(nameID)) {
          throw new Error('Name table entry "' + key + '" does not exist, see nameTableNames for complete list.');
        }
        namesWithNumericKeys[nameID] = names[key];
        nameIDs.push(nameID);
      }
      var macLanguageIds = reverseDict(macLanguages);
      var windowsLanguageIds = reverseDict(windowsLanguages);
      var nameRecords = [];
      var stringPool = [];
      for (var i = 0;i < nameIDs.length; i++) {
        nameID = nameIDs[i];
        var translations = namesWithNumericKeys[nameID];
        for (var lang in translations) {
          var text = translations[lang];
          var macPlatform = 1;
          var macLanguage = macLanguageIds[lang];
          var macScript = macLanguageToScript[macLanguage];
          var macEncoding = getEncoding(macPlatform, macScript, macLanguage);
          var macName = encode.MACSTRING(text, macEncoding);
          if (macName === undefined) {
            macPlatform = 0;
            macLanguage = ltag.indexOf(lang);
            if (macLanguage < 0) {
              macLanguage = ltag.length;
              ltag.push(lang);
            }
            macScript = 4;
            macName = encode.UTF16(text);
          }
          var macNameOffset = addStringToPool(macName, stringPool);
          nameRecords.push(makeNameRecord(macPlatform, macScript, macLanguage, nameID, macName.length, macNameOffset));
          var winLanguage = windowsLanguageIds[lang];
          if (winLanguage !== undefined) {
            var winName = encode.UTF16(text);
            var winNameOffset = addStringToPool(winName, stringPool);
            nameRecords.push(makeNameRecord(3, 1, winLanguage, nameID, winName.length, winNameOffset));
          }
        }
      }
      nameRecords.sort(function(a, b) {
        return a.platformID - b.platformID || a.encodingID - b.encodingID || a.languageID - b.languageID || a.nameID - b.nameID;
      });
      var t = new table.Table("name", [
        { name: "format", type: "USHORT", value: 0 },
        { name: "count", type: "USHORT", value: nameRecords.length },
        { name: "stringOffset", type: "USHORT", value: 6 + nameRecords.length * 12 }
      ]);
      for (var r = 0;r < nameRecords.length; r++) {
        t.fields.push({ name: "record_" + r, type: "RECORD", value: nameRecords[r] });
      }
      t.fields.push({ name: "strings", type: "LITERAL", value: stringPool });
      return t;
    }
    var _name = { parse: parseNameTable, make: makeNameTable };
    var unicodeRanges = [
      { begin: 0, end: 127 },
      { begin: 128, end: 255 },
      { begin: 256, end: 383 },
      { begin: 384, end: 591 },
      { begin: 592, end: 687 },
      { begin: 688, end: 767 },
      { begin: 768, end: 879 },
      { begin: 880, end: 1023 },
      { begin: 11392, end: 11519 },
      { begin: 1024, end: 1279 },
      { begin: 1328, end: 1423 },
      { begin: 1424, end: 1535 },
      { begin: 42240, end: 42559 },
      { begin: 1536, end: 1791 },
      { begin: 1984, end: 2047 },
      { begin: 2304, end: 2431 },
      { begin: 2432, end: 2559 },
      { begin: 2560, end: 2687 },
      { begin: 2688, end: 2815 },
      { begin: 2816, end: 2943 },
      { begin: 2944, end: 3071 },
      { begin: 3072, end: 3199 },
      { begin: 3200, end: 3327 },
      { begin: 3328, end: 3455 },
      { begin: 3584, end: 3711 },
      { begin: 3712, end: 3839 },
      { begin: 4256, end: 4351 },
      { begin: 6912, end: 7039 },
      { begin: 4352, end: 4607 },
      { begin: 7680, end: 7935 },
      { begin: 7936, end: 8191 },
      { begin: 8192, end: 8303 },
      { begin: 8304, end: 8351 },
      { begin: 8352, end: 8399 },
      { begin: 8400, end: 8447 },
      { begin: 8448, end: 8527 },
      { begin: 8528, end: 8591 },
      { begin: 8592, end: 8703 },
      { begin: 8704, end: 8959 },
      { begin: 8960, end: 9215 },
      { begin: 9216, end: 9279 },
      { begin: 9280, end: 9311 },
      { begin: 9312, end: 9471 },
      { begin: 9472, end: 9599 },
      { begin: 9600, end: 9631 },
      { begin: 9632, end: 9727 },
      { begin: 9728, end: 9983 },
      { begin: 9984, end: 10175 },
      { begin: 12288, end: 12351 },
      { begin: 12352, end: 12447 },
      { begin: 12448, end: 12543 },
      { begin: 12544, end: 12591 },
      { begin: 12592, end: 12687 },
      { begin: 43072, end: 43135 },
      { begin: 12800, end: 13055 },
      { begin: 13056, end: 13311 },
      { begin: 44032, end: 55215 },
      { begin: 55296, end: 57343 },
      { begin: 67840, end: 67871 },
      { begin: 19968, end: 40959 },
      { begin: 57344, end: 63743 },
      { begin: 12736, end: 12783 },
      { begin: 64256, end: 64335 },
      { begin: 64336, end: 65023 },
      { begin: 65056, end: 65071 },
      { begin: 65040, end: 65055 },
      { begin: 65104, end: 65135 },
      { begin: 65136, end: 65279 },
      { begin: 65280, end: 65519 },
      { begin: 65520, end: 65535 },
      { begin: 3840, end: 4095 },
      { begin: 1792, end: 1871 },
      { begin: 1920, end: 1983 },
      { begin: 3456, end: 3583 },
      { begin: 4096, end: 4255 },
      { begin: 4608, end: 4991 },
      { begin: 5024, end: 5119 },
      { begin: 5120, end: 5759 },
      { begin: 5760, end: 5791 },
      { begin: 5792, end: 5887 },
      { begin: 6016, end: 6143 },
      { begin: 6144, end: 6319 },
      { begin: 10240, end: 10495 },
      { begin: 40960, end: 42127 },
      { begin: 5888, end: 5919 },
      { begin: 66304, end: 66351 },
      { begin: 66352, end: 66383 },
      { begin: 66560, end: 66639 },
      { begin: 118784, end: 119039 },
      { begin: 119808, end: 120831 },
      { begin: 1044480, end: 1048573 },
      { begin: 65024, end: 65039 },
      { begin: 917504, end: 917631 },
      { begin: 6400, end: 6479 },
      { begin: 6480, end: 6527 },
      { begin: 6528, end: 6623 },
      { begin: 6656, end: 6687 },
      { begin: 11264, end: 11359 },
      { begin: 11568, end: 11647 },
      { begin: 19904, end: 19967 },
      { begin: 43008, end: 43055 },
      { begin: 65536, end: 65663 },
      { begin: 65856, end: 65935 },
      { begin: 66432, end: 66463 },
      { begin: 66464, end: 66527 },
      { begin: 66640, end: 66687 },
      { begin: 66688, end: 66735 },
      { begin: 67584, end: 67647 },
      { begin: 68096, end: 68191 },
      { begin: 119552, end: 119647 },
      { begin: 73728, end: 74751 },
      { begin: 119648, end: 119679 },
      { begin: 7040, end: 7103 },
      { begin: 7168, end: 7247 },
      { begin: 7248, end: 7295 },
      { begin: 43136, end: 43231 },
      { begin: 43264, end: 43311 },
      { begin: 43312, end: 43359 },
      { begin: 43520, end: 43615 },
      { begin: 65936, end: 65999 },
      { begin: 66000, end: 66047 },
      { begin: 66208, end: 66271 },
      { begin: 127024, end: 127135 }
    ];
    function getUnicodeRange(unicode) {
      for (var i = 0;i < unicodeRanges.length; i += 1) {
        var range = unicodeRanges[i];
        if (unicode >= range.begin && unicode < range.end) {
          return i;
        }
      }
      return -1;
    }
    function parseOS2Table(data, start) {
      var os2 = {};
      var p = new parse.Parser(data, start);
      os2.version = p.parseUShort();
      os2.xAvgCharWidth = p.parseShort();
      os2.usWeightClass = p.parseUShort();
      os2.usWidthClass = p.parseUShort();
      os2.fsType = p.parseUShort();
      os2.ySubscriptXSize = p.parseShort();
      os2.ySubscriptYSize = p.parseShort();
      os2.ySubscriptXOffset = p.parseShort();
      os2.ySubscriptYOffset = p.parseShort();
      os2.ySuperscriptXSize = p.parseShort();
      os2.ySuperscriptYSize = p.parseShort();
      os2.ySuperscriptXOffset = p.parseShort();
      os2.ySuperscriptYOffset = p.parseShort();
      os2.yStrikeoutSize = p.parseShort();
      os2.yStrikeoutPosition = p.parseShort();
      os2.sFamilyClass = p.parseShort();
      os2.panose = [];
      for (var i = 0;i < 10; i++) {
        os2.panose[i] = p.parseByte();
      }
      os2.ulUnicodeRange1 = p.parseULong();
      os2.ulUnicodeRange2 = p.parseULong();
      os2.ulUnicodeRange3 = p.parseULong();
      os2.ulUnicodeRange4 = p.parseULong();
      os2.achVendID = String.fromCharCode(p.parseByte(), p.parseByte(), p.parseByte(), p.parseByte());
      os2.fsSelection = p.parseUShort();
      os2.usFirstCharIndex = p.parseUShort();
      os2.usLastCharIndex = p.parseUShort();
      os2.sTypoAscender = p.parseShort();
      os2.sTypoDescender = p.parseShort();
      os2.sTypoLineGap = p.parseShort();
      os2.usWinAscent = p.parseUShort();
      os2.usWinDescent = p.parseUShort();
      if (os2.version >= 1) {
        os2.ulCodePageRange1 = p.parseULong();
        os2.ulCodePageRange2 = p.parseULong();
      }
      if (os2.version >= 2) {
        os2.sxHeight = p.parseShort();
        os2.sCapHeight = p.parseShort();
        os2.usDefaultChar = p.parseUShort();
        os2.usBreakChar = p.parseUShort();
        os2.usMaxContent = p.parseUShort();
      }
      return os2;
    }
    function makeOS2Table(options) {
      return new table.Table("OS/2", [
        { name: "version", type: "USHORT", value: 3 },
        { name: "xAvgCharWidth", type: "SHORT", value: 0 },
        { name: "usWeightClass", type: "USHORT", value: 0 },
        { name: "usWidthClass", type: "USHORT", value: 0 },
        { name: "fsType", type: "USHORT", value: 0 },
        { name: "ySubscriptXSize", type: "SHORT", value: 650 },
        { name: "ySubscriptYSize", type: "SHORT", value: 699 },
        { name: "ySubscriptXOffset", type: "SHORT", value: 0 },
        { name: "ySubscriptYOffset", type: "SHORT", value: 140 },
        { name: "ySuperscriptXSize", type: "SHORT", value: 650 },
        { name: "ySuperscriptYSize", type: "SHORT", value: 699 },
        { name: "ySuperscriptXOffset", type: "SHORT", value: 0 },
        { name: "ySuperscriptYOffset", type: "SHORT", value: 479 },
        { name: "yStrikeoutSize", type: "SHORT", value: 49 },
        { name: "yStrikeoutPosition", type: "SHORT", value: 258 },
        { name: "sFamilyClass", type: "SHORT", value: 0 },
        { name: "bFamilyType", type: "BYTE", value: 0 },
        { name: "bSerifStyle", type: "BYTE", value: 0 },
        { name: "bWeight", type: "BYTE", value: 0 },
        { name: "bProportion", type: "BYTE", value: 0 },
        { name: "bContrast", type: "BYTE", value: 0 },
        { name: "bStrokeVariation", type: "BYTE", value: 0 },
        { name: "bArmStyle", type: "BYTE", value: 0 },
        { name: "bLetterform", type: "BYTE", value: 0 },
        { name: "bMidline", type: "BYTE", value: 0 },
        { name: "bXHeight", type: "BYTE", value: 0 },
        { name: "ulUnicodeRange1", type: "ULONG", value: 0 },
        { name: "ulUnicodeRange2", type: "ULONG", value: 0 },
        { name: "ulUnicodeRange3", type: "ULONG", value: 0 },
        { name: "ulUnicodeRange4", type: "ULONG", value: 0 },
        { name: "achVendID", type: "CHARARRAY", value: "XXXX" },
        { name: "fsSelection", type: "USHORT", value: 0 },
        { name: "usFirstCharIndex", type: "USHORT", value: 0 },
        { name: "usLastCharIndex", type: "USHORT", value: 0 },
        { name: "sTypoAscender", type: "SHORT", value: 0 },
        { name: "sTypoDescender", type: "SHORT", value: 0 },
        { name: "sTypoLineGap", type: "SHORT", value: 0 },
        { name: "usWinAscent", type: "USHORT", value: 0 },
        { name: "usWinDescent", type: "USHORT", value: 0 },
        { name: "ulCodePageRange1", type: "ULONG", value: 0 },
        { name: "ulCodePageRange2", type: "ULONG", value: 0 },
        { name: "sxHeight", type: "SHORT", value: 0 },
        { name: "sCapHeight", type: "SHORT", value: 0 },
        { name: "usDefaultChar", type: "USHORT", value: 0 },
        { name: "usBreakChar", type: "USHORT", value: 0 },
        { name: "usMaxContext", type: "USHORT", value: 0 }
      ], options);
    }
    var os2 = { parse: parseOS2Table, make: makeOS2Table, unicodeRanges, getUnicodeRange };
    function parsePostTable(data, start) {
      var post = {};
      var p = new parse.Parser(data, start);
      post.version = p.parseVersion();
      post.italicAngle = p.parseFixed();
      post.underlinePosition = p.parseShort();
      post.underlineThickness = p.parseShort();
      post.isFixedPitch = p.parseULong();
      post.minMemType42 = p.parseULong();
      post.maxMemType42 = p.parseULong();
      post.minMemType1 = p.parseULong();
      post.maxMemType1 = p.parseULong();
      switch (post.version) {
        case 1:
          post.names = standardNames.slice();
          break;
        case 2:
          post.numberOfGlyphs = p.parseUShort();
          post.glyphNameIndex = new Array(post.numberOfGlyphs);
          for (var i = 0;i < post.numberOfGlyphs; i++) {
            post.glyphNameIndex[i] = p.parseUShort();
          }
          post.names = [];
          for (var i$1 = 0;i$1 < post.numberOfGlyphs; i$1++) {
            if (post.glyphNameIndex[i$1] >= standardNames.length) {
              var nameLength = p.parseChar();
              post.names.push(p.parseString(nameLength));
            }
          }
          break;
        case 2.5:
          post.numberOfGlyphs = p.parseUShort();
          post.offset = new Array(post.numberOfGlyphs);
          for (var i$2 = 0;i$2 < post.numberOfGlyphs; i$2++) {
            post.offset[i$2] = p.parseChar();
          }
          break;
      }
      return post;
    }
    function makePostTable() {
      return new table.Table("post", [
        { name: "version", type: "FIXED", value: 196608 },
        { name: "italicAngle", type: "FIXED", value: 0 },
        { name: "underlinePosition", type: "FWORD", value: 0 },
        { name: "underlineThickness", type: "FWORD", value: 0 },
        { name: "isFixedPitch", type: "ULONG", value: 0 },
        { name: "minMemType42", type: "ULONG", value: 0 },
        { name: "maxMemType42", type: "ULONG", value: 0 },
        { name: "minMemType1", type: "ULONG", value: 0 },
        { name: "maxMemType1", type: "ULONG", value: 0 }
      ]);
    }
    var post = { parse: parsePostTable, make: makePostTable };
    var subtableParsers = new Array(9);
    subtableParsers[1] = function parseLookup1() {
      var start = this.offset + this.relativeOffset;
      var substFormat = this.parseUShort();
      if (substFormat === 1) {
        return {
          substFormat: 1,
          coverage: this.parsePointer(Parser.coverage),
          deltaGlyphId: this.parseUShort()
        };
      } else if (substFormat === 2) {
        return {
          substFormat: 2,
          coverage: this.parsePointer(Parser.coverage),
          substitute: this.parseOffset16List()
        };
      }
      check.assert(false, "0x" + start.toString(16) + ": lookup type 1 format must be 1 or 2.");
    };
    subtableParsers[2] = function parseLookup2() {
      var substFormat = this.parseUShort();
      check.argument(substFormat === 1, "GSUB Multiple Substitution Subtable identifier-format must be 1");
      return {
        substFormat,
        coverage: this.parsePointer(Parser.coverage),
        sequences: this.parseListOfLists()
      };
    };
    subtableParsers[3] = function parseLookup3() {
      var substFormat = this.parseUShort();
      check.argument(substFormat === 1, "GSUB Alternate Substitution Subtable identifier-format must be 1");
      return {
        substFormat,
        coverage: this.parsePointer(Parser.coverage),
        alternateSets: this.parseListOfLists()
      };
    };
    subtableParsers[4] = function parseLookup4() {
      var substFormat = this.parseUShort();
      check.argument(substFormat === 1, "GSUB ligature table identifier-format must be 1");
      return {
        substFormat,
        coverage: this.parsePointer(Parser.coverage),
        ligatureSets: this.parseListOfLists(function() {
          return {
            ligGlyph: this.parseUShort(),
            components: this.parseUShortList(this.parseUShort() - 1)
          };
        })
      };
    };
    var lookupRecordDesc = {
      sequenceIndex: Parser.uShort,
      lookupListIndex: Parser.uShort
    };
    subtableParsers[5] = function parseLookup5() {
      var start = this.offset + this.relativeOffset;
      var substFormat = this.parseUShort();
      if (substFormat === 1) {
        return {
          substFormat,
          coverage: this.parsePointer(Parser.coverage),
          ruleSets: this.parseListOfLists(function() {
            var glyphCount = this.parseUShort();
            var substCount = this.parseUShort();
            return {
              input: this.parseUShortList(glyphCount - 1),
              lookupRecords: this.parseRecordList(substCount, lookupRecordDesc)
            };
          })
        };
      } else if (substFormat === 2) {
        return {
          substFormat,
          coverage: this.parsePointer(Parser.coverage),
          classDef: this.parsePointer(Parser.classDef),
          classSets: this.parseListOfLists(function() {
            var glyphCount = this.parseUShort();
            var substCount = this.parseUShort();
            return {
              classes: this.parseUShortList(glyphCount - 1),
              lookupRecords: this.parseRecordList(substCount, lookupRecordDesc)
            };
          })
        };
      } else if (substFormat === 3) {
        var glyphCount = this.parseUShort();
        var substCount = this.parseUShort();
        return {
          substFormat,
          coverages: this.parseList(glyphCount, Parser.pointer(Parser.coverage)),
          lookupRecords: this.parseRecordList(substCount, lookupRecordDesc)
        };
      }
      check.assert(false, "0x" + start.toString(16) + ": lookup type 5 format must be 1, 2 or 3.");
    };
    subtableParsers[6] = function parseLookup6() {
      var start = this.offset + this.relativeOffset;
      var substFormat = this.parseUShort();
      if (substFormat === 1) {
        return {
          substFormat: 1,
          coverage: this.parsePointer(Parser.coverage),
          chainRuleSets: this.parseListOfLists(function() {
            return {
              backtrack: this.parseUShortList(),
              input: this.parseUShortList(this.parseShort() - 1),
              lookahead: this.parseUShortList(),
              lookupRecords: this.parseRecordList(lookupRecordDesc)
            };
          })
        };
      } else if (substFormat === 2) {
        return {
          substFormat: 2,
          coverage: this.parsePointer(Parser.coverage),
          backtrackClassDef: this.parsePointer(Parser.classDef),
          inputClassDef: this.parsePointer(Parser.classDef),
          lookaheadClassDef: this.parsePointer(Parser.classDef),
          chainClassSet: this.parseListOfLists(function() {
            return {
              backtrack: this.parseUShortList(),
              input: this.parseUShortList(this.parseShort() - 1),
              lookahead: this.parseUShortList(),
              lookupRecords: this.parseRecordList(lookupRecordDesc)
            };
          })
        };
      } else if (substFormat === 3) {
        return {
          substFormat: 3,
          backtrackCoverage: this.parseList(Parser.pointer(Parser.coverage)),
          inputCoverage: this.parseList(Parser.pointer(Parser.coverage)),
          lookaheadCoverage: this.parseList(Parser.pointer(Parser.coverage)),
          lookupRecords: this.parseRecordList(lookupRecordDesc)
        };
      }
      check.assert(false, "0x" + start.toString(16) + ": lookup type 6 format must be 1, 2 or 3.");
    };
    subtableParsers[7] = function parseLookup7() {
      var substFormat = this.parseUShort();
      check.argument(substFormat === 1, "GSUB Extension Substitution subtable identifier-format must be 1");
      var extensionLookupType = this.parseUShort();
      var extensionParser = new Parser(this.data, this.offset + this.parseULong());
      return {
        substFormat: 1,
        lookupType: extensionLookupType,
        extension: subtableParsers[extensionLookupType].call(extensionParser)
      };
    };
    subtableParsers[8] = function parseLookup8() {
      var substFormat = this.parseUShort();
      check.argument(substFormat === 1, "GSUB Reverse Chaining Contextual Single Substitution Subtable identifier-format must be 1");
      return {
        substFormat,
        coverage: this.parsePointer(Parser.coverage),
        backtrackCoverage: this.parseList(Parser.pointer(Parser.coverage)),
        lookaheadCoverage: this.parseList(Parser.pointer(Parser.coverage)),
        substitutes: this.parseUShortList()
      };
    };
    function parseGsubTable(data, start) {
      start = start || 0;
      var p = new Parser(data, start);
      var tableVersion = p.parseVersion(1);
      check.argument(tableVersion === 1 || tableVersion === 1.1, "Unsupported GSUB table version.");
      if (tableVersion === 1) {
        return {
          version: tableVersion,
          scripts: p.parseScriptList(),
          features: p.parseFeatureList(),
          lookups: p.parseLookupList(subtableParsers)
        };
      } else {
        return {
          version: tableVersion,
          scripts: p.parseScriptList(),
          features: p.parseFeatureList(),
          lookups: p.parseLookupList(subtableParsers),
          variations: p.parseFeatureVariationsList()
        };
      }
    }
    var subtableMakers = new Array(9);
    subtableMakers[1] = function makeLookup1(subtable) {
      if (subtable.substFormat === 1) {
        return new table.Table("substitutionTable", [
          { name: "substFormat", type: "USHORT", value: 1 },
          { name: "coverage", type: "TABLE", value: new table.Coverage(subtable.coverage) },
          { name: "deltaGlyphID", type: "USHORT", value: subtable.deltaGlyphId }
        ]);
      } else {
        return new table.Table("substitutionTable", [
          { name: "substFormat", type: "USHORT", value: 2 },
          { name: "coverage", type: "TABLE", value: new table.Coverage(subtable.coverage) }
        ].concat(table.ushortList("substitute", subtable.substitute)));
      }
    };
    subtableMakers[2] = function makeLookup2(subtable) {
      check.assert(subtable.substFormat === 1, "Lookup type 2 substFormat must be 1.");
      return new table.Table("substitutionTable", [
        { name: "substFormat", type: "USHORT", value: 1 },
        { name: "coverage", type: "TABLE", value: new table.Coverage(subtable.coverage) }
      ].concat(table.tableList("seqSet", subtable.sequences, function(sequenceSet) {
        return new table.Table("sequenceSetTable", table.ushortList("sequence", sequenceSet));
      })));
    };
    subtableMakers[3] = function makeLookup3(subtable) {
      check.assert(subtable.substFormat === 1, "Lookup type 3 substFormat must be 1.");
      return new table.Table("substitutionTable", [
        { name: "substFormat", type: "USHORT", value: 1 },
        { name: "coverage", type: "TABLE", value: new table.Coverage(subtable.coverage) }
      ].concat(table.tableList("altSet", subtable.alternateSets, function(alternateSet) {
        return new table.Table("alternateSetTable", table.ushortList("alternate", alternateSet));
      })));
    };
    subtableMakers[4] = function makeLookup4(subtable) {
      check.assert(subtable.substFormat === 1, "Lookup type 4 substFormat must be 1.");
      return new table.Table("substitutionTable", [
        { name: "substFormat", type: "USHORT", value: 1 },
        { name: "coverage", type: "TABLE", value: new table.Coverage(subtable.coverage) }
      ].concat(table.tableList("ligSet", subtable.ligatureSets, function(ligatureSet) {
        return new table.Table("ligatureSetTable", table.tableList("ligature", ligatureSet, function(ligature) {
          return new table.Table("ligatureTable", [{ name: "ligGlyph", type: "USHORT", value: ligature.ligGlyph }].concat(table.ushortList("component", ligature.components, ligature.components.length + 1)));
        }));
      })));
    };
    subtableMakers[6] = function makeLookup6(subtable) {
      if (subtable.substFormat === 1) {
        var returnTable = new table.Table("chainContextTable", [
          { name: "substFormat", type: "USHORT", value: subtable.substFormat },
          { name: "coverage", type: "TABLE", value: new table.Coverage(subtable.coverage) }
        ].concat(table.tableList("chainRuleSet", subtable.chainRuleSets, function(chainRuleSet) {
          return new table.Table("chainRuleSetTable", table.tableList("chainRule", chainRuleSet, function(chainRule) {
            var tableData = table.ushortList("backtrackGlyph", chainRule.backtrack, chainRule.backtrack.length).concat(table.ushortList("inputGlyph", chainRule.input, chainRule.input.length + 1)).concat(table.ushortList("lookaheadGlyph", chainRule.lookahead, chainRule.lookahead.length)).concat(table.ushortList("substitution", [], chainRule.lookupRecords.length));
            chainRule.lookupRecords.forEach(function(record, i) {
              tableData = tableData.concat({ name: "sequenceIndex" + i, type: "USHORT", value: record.sequenceIndex }).concat({ name: "lookupListIndex" + i, type: "USHORT", value: record.lookupListIndex });
            });
            return new table.Table("chainRuleTable", tableData);
          }));
        })));
        return returnTable;
      } else if (subtable.substFormat === 2) {
        check.assert(false, "lookup type 6 format 2 is not yet supported.");
      } else if (subtable.substFormat === 3) {
        var tableData = [
          { name: "substFormat", type: "USHORT", value: subtable.substFormat }
        ];
        tableData.push({ name: "backtrackGlyphCount", type: "USHORT", value: subtable.backtrackCoverage.length });
        subtable.backtrackCoverage.forEach(function(coverage, i) {
          tableData.push({ name: "backtrackCoverage" + i, type: "TABLE", value: new table.Coverage(coverage) });
        });
        tableData.push({ name: "inputGlyphCount", type: "USHORT", value: subtable.inputCoverage.length });
        subtable.inputCoverage.forEach(function(coverage, i) {
          tableData.push({ name: "inputCoverage" + i, type: "TABLE", value: new table.Coverage(coverage) });
        });
        tableData.push({ name: "lookaheadGlyphCount", type: "USHORT", value: subtable.lookaheadCoverage.length });
        subtable.lookaheadCoverage.forEach(function(coverage, i) {
          tableData.push({ name: "lookaheadCoverage" + i, type: "TABLE", value: new table.Coverage(coverage) });
        });
        tableData.push({ name: "substitutionCount", type: "USHORT", value: subtable.lookupRecords.length });
        subtable.lookupRecords.forEach(function(record, i) {
          tableData = tableData.concat({ name: "sequenceIndex" + i, type: "USHORT", value: record.sequenceIndex }).concat({ name: "lookupListIndex" + i, type: "USHORT", value: record.lookupListIndex });
        });
        var returnTable$1 = new table.Table("chainContextTable", tableData);
        return returnTable$1;
      }
      check.assert(false, "lookup type 6 format must be 1, 2 or 3.");
    };
    function makeGsubTable(gsub) {
      return new table.Table("GSUB", [
        { name: "version", type: "ULONG", value: 65536 },
        { name: "scripts", type: "TABLE", value: new table.ScriptList(gsub.scripts) },
        { name: "features", type: "TABLE", value: new table.FeatureList(gsub.features) },
        { name: "lookups", type: "TABLE", value: new table.LookupList(gsub.lookups, subtableMakers) }
      ]);
    }
    var gsub = { parse: parseGsubTable, make: makeGsubTable };
    function parseMetaTable(data, start) {
      var p = new parse.Parser(data, start);
      var tableVersion = p.parseULong();
      check.argument(tableVersion === 1, "Unsupported META table version.");
      p.parseULong();
      p.parseULong();
      var numDataMaps = p.parseULong();
      var tags = {};
      for (var i = 0;i < numDataMaps; i++) {
        var tag = p.parseTag();
        var dataOffset = p.parseULong();
        var dataLength = p.parseULong();
        var text = decode.UTF8(data, start + dataOffset, dataLength);
        tags[tag] = text;
      }
      return tags;
    }
    function makeMetaTable(tags) {
      var numTags = Object.keys(tags).length;
      var stringPool = "";
      var stringPoolOffset = 16 + numTags * 12;
      var result = new table.Table("meta", [
        { name: "version", type: "ULONG", value: 1 },
        { name: "flags", type: "ULONG", value: 0 },
        { name: "offset", type: "ULONG", value: stringPoolOffset },
        { name: "numTags", type: "ULONG", value: numTags }
      ]);
      for (var tag in tags) {
        var pos = stringPool.length;
        stringPool += tags[tag];
        result.fields.push({ name: "tag " + tag, type: "TAG", value: tag });
        result.fields.push({ name: "offset " + tag, type: "ULONG", value: stringPoolOffset + pos });
        result.fields.push({ name: "length " + tag, type: "ULONG", value: tags[tag].length });
      }
      result.fields.push({ name: "stringPool", type: "CHARARRAY", value: stringPool });
      return result;
    }
    var meta = { parse: parseMetaTable, make: makeMetaTable };
    function log2(v) {
      return Math.log(v) / Math.log(2) | 0;
    }
    function computeCheckSum(bytes) {
      while (bytes.length % 4 !== 0) {
        bytes.push(0);
      }
      var sum = 0;
      for (var i = 0;i < bytes.length; i += 4) {
        sum += (bytes[i] << 24) + (bytes[i + 1] << 16) + (bytes[i + 2] << 8) + bytes[i + 3];
      }
      sum %= Math.pow(2, 32);
      return sum;
    }
    function makeTableRecord(tag, checkSum, offset, length) {
      return new table.Record("Table Record", [
        { name: "tag", type: "TAG", value: tag !== undefined ? tag : "" },
        { name: "checkSum", type: "ULONG", value: checkSum !== undefined ? checkSum : 0 },
        { name: "offset", type: "ULONG", value: offset !== undefined ? offset : 0 },
        { name: "length", type: "ULONG", value: length !== undefined ? length : 0 }
      ]);
    }
    function makeSfntTable(tables) {
      var sfnt = new table.Table("sfnt", [
        { name: "version", type: "TAG", value: "OTTO" },
        { name: "numTables", type: "USHORT", value: 0 },
        { name: "searchRange", type: "USHORT", value: 0 },
        { name: "entrySelector", type: "USHORT", value: 0 },
        { name: "rangeShift", type: "USHORT", value: 0 }
      ]);
      sfnt.tables = tables;
      sfnt.numTables = tables.length;
      var highestPowerOf2 = Math.pow(2, log2(sfnt.numTables));
      sfnt.searchRange = 16 * highestPowerOf2;
      sfnt.entrySelector = log2(highestPowerOf2);
      sfnt.rangeShift = sfnt.numTables * 16 - sfnt.searchRange;
      var recordFields = [];
      var tableFields = [];
      var offset = sfnt.sizeOf() + makeTableRecord().sizeOf() * sfnt.numTables;
      while (offset % 4 !== 0) {
        offset += 1;
        tableFields.push({ name: "padding", type: "BYTE", value: 0 });
      }
      for (var i = 0;i < tables.length; i += 1) {
        var t = tables[i];
        check.argument(t.tableName.length === 4, "Table name" + t.tableName + " is invalid.");
        var tableLength = t.sizeOf();
        var tableRecord = makeTableRecord(t.tableName, computeCheckSum(t.encode()), offset, tableLength);
        recordFields.push({ name: tableRecord.tag + " Table Record", type: "RECORD", value: tableRecord });
        tableFields.push({ name: t.tableName + " table", type: "RECORD", value: t });
        offset += tableLength;
        check.argument(!isNaN(offset), "Something went wrong calculating the offset.");
        while (offset % 4 !== 0) {
          offset += 1;
          tableFields.push({ name: "padding", type: "BYTE", value: 0 });
        }
      }
      recordFields.sort(function(r1, r2) {
        if (r1.value.tag > r2.value.tag) {
          return 1;
        } else {
          return -1;
        }
      });
      sfnt.fields = sfnt.fields.concat(recordFields);
      sfnt.fields = sfnt.fields.concat(tableFields);
      return sfnt;
    }
    function metricsForChar(font, chars, notFoundMetrics) {
      for (var i = 0;i < chars.length; i += 1) {
        var glyphIndex = font.charToGlyphIndex(chars[i]);
        if (glyphIndex > 0) {
          var glyph = font.glyphs.get(glyphIndex);
          return glyph.getMetrics();
        }
      }
      return notFoundMetrics;
    }
    function average(vs) {
      var sum = 0;
      for (var i = 0;i < vs.length; i += 1) {
        sum += vs[i];
      }
      return sum / vs.length;
    }
    function fontToSfntTable(font) {
      var xMins = [];
      var yMins = [];
      var xMaxs = [];
      var yMaxs = [];
      var advanceWidths = [];
      var leftSideBearings = [];
      var rightSideBearings = [];
      var firstCharIndex;
      var lastCharIndex = 0;
      var ulUnicodeRange1 = 0;
      var ulUnicodeRange2 = 0;
      var ulUnicodeRange3 = 0;
      var ulUnicodeRange4 = 0;
      for (var i = 0;i < font.glyphs.length; i += 1) {
        var glyph = font.glyphs.get(i);
        var unicode = glyph.unicode | 0;
        if (isNaN(glyph.advanceWidth)) {
          throw new Error("Glyph " + glyph.name + " (" + i + "): advanceWidth is not a number.");
        }
        if (firstCharIndex > unicode || firstCharIndex === undefined) {
          if (unicode > 0) {
            firstCharIndex = unicode;
          }
        }
        if (lastCharIndex < unicode) {
          lastCharIndex = unicode;
        }
        var position = os2.getUnicodeRange(unicode);
        if (position < 32) {
          ulUnicodeRange1 |= 1 << position;
        } else if (position < 64) {
          ulUnicodeRange2 |= 1 << position - 32;
        } else if (position < 96) {
          ulUnicodeRange3 |= 1 << position - 64;
        } else if (position < 123) {
          ulUnicodeRange4 |= 1 << position - 96;
        } else {
          throw new Error("Unicode ranges bits > 123 are reserved for internal usage");
        }
        if (glyph.name === ".notdef") {
          continue;
        }
        var metrics = glyph.getMetrics();
        xMins.push(metrics.xMin);
        yMins.push(metrics.yMin);
        xMaxs.push(metrics.xMax);
        yMaxs.push(metrics.yMax);
        leftSideBearings.push(metrics.leftSideBearing);
        rightSideBearings.push(metrics.rightSideBearing);
        advanceWidths.push(glyph.advanceWidth);
      }
      var globals = {
        xMin: Math.min.apply(null, xMins),
        yMin: Math.min.apply(null, yMins),
        xMax: Math.max.apply(null, xMaxs),
        yMax: Math.max.apply(null, yMaxs),
        advanceWidthMax: Math.max.apply(null, advanceWidths),
        advanceWidthAvg: average(advanceWidths),
        minLeftSideBearing: Math.min.apply(null, leftSideBearings),
        maxLeftSideBearing: Math.max.apply(null, leftSideBearings),
        minRightSideBearing: Math.min.apply(null, rightSideBearings)
      };
      globals.ascender = font.ascender;
      globals.descender = font.descender;
      var headTable = head.make({
        flags: 3,
        unitsPerEm: font.unitsPerEm,
        xMin: globals.xMin,
        yMin: globals.yMin,
        xMax: globals.xMax,
        yMax: globals.yMax,
        lowestRecPPEM: 3,
        createdTimestamp: font.createdTimestamp
      });
      var hheaTable = hhea.make({
        ascender: globals.ascender,
        descender: globals.descender,
        advanceWidthMax: globals.advanceWidthMax,
        minLeftSideBearing: globals.minLeftSideBearing,
        minRightSideBearing: globals.minRightSideBearing,
        xMaxExtent: globals.maxLeftSideBearing + (globals.xMax - globals.xMin),
        numberOfHMetrics: font.glyphs.length
      });
      var maxpTable = maxp.make(font.glyphs.length);
      var os2Table = os2.make(Object.assign({
        xAvgCharWidth: Math.round(globals.advanceWidthAvg),
        usFirstCharIndex: firstCharIndex,
        usLastCharIndex: lastCharIndex,
        ulUnicodeRange1,
        ulUnicodeRange2,
        ulUnicodeRange3,
        ulUnicodeRange4,
        sTypoAscender: globals.ascender,
        sTypoDescender: globals.descender,
        sTypoLineGap: 0,
        usWinAscent: globals.yMax,
        usWinDescent: Math.abs(globals.yMin),
        ulCodePageRange1: 1,
        sxHeight: metricsForChar(font, "xyvw", { yMax: Math.round(globals.ascender / 2) }).yMax,
        sCapHeight: metricsForChar(font, "HIKLEFJMNTZBDPRAGOQSUVWXY", globals).yMax,
        usDefaultChar: font.hasChar(" ") ? 32 : 0,
        usBreakChar: font.hasChar(" ") ? 32 : 0
      }, font.tables.os2));
      var hmtxTable = hmtx.make(font.glyphs);
      var cmapTable = cmap.make(font.glyphs);
      var englishFamilyName = font.getEnglishName("fontFamily");
      var englishStyleName = font.getEnglishName("fontSubfamily");
      var englishFullName = englishFamilyName + " " + englishStyleName;
      var postScriptName = font.getEnglishName("postScriptName");
      if (!postScriptName) {
        postScriptName = englishFamilyName.replace(/\s/g, "") + "-" + englishStyleName;
      }
      var names = {};
      for (var n in font.names) {
        names[n] = font.names[n];
      }
      if (!names.uniqueID) {
        names.uniqueID = { en: font.getEnglishName("manufacturer") + ":" + englishFullName };
      }
      if (!names.postScriptName) {
        names.postScriptName = { en: postScriptName };
      }
      if (!names.preferredFamily) {
        names.preferredFamily = font.names.fontFamily;
      }
      if (!names.preferredSubfamily) {
        names.preferredSubfamily = font.names.fontSubfamily;
      }
      var languageTags = [];
      var nameTable = _name.make(names, languageTags);
      var ltagTable = languageTags.length > 0 ? ltag.make(languageTags) : undefined;
      var postTable = post.make();
      var cffTable = cff.make(font.glyphs, {
        version: font.getEnglishName("version"),
        fullName: englishFullName,
        familyName: englishFamilyName,
        weightName: englishStyleName,
        postScriptName,
        unitsPerEm: font.unitsPerEm,
        fontBBox: [0, globals.yMin, globals.ascender, globals.advanceWidthMax]
      });
      var metaTable = font.metas && Object.keys(font.metas).length > 0 ? meta.make(font.metas) : undefined;
      var tables = [headTable, hheaTable, maxpTable, os2Table, nameTable, cmapTable, postTable, cffTable, hmtxTable];
      if (ltagTable) {
        tables.push(ltagTable);
      }
      if (font.tables.gsub) {
        tables.push(gsub.make(font.tables.gsub));
      }
      if (metaTable) {
        tables.push(metaTable);
      }
      var sfntTable = makeSfntTable(tables);
      var bytes = sfntTable.encode();
      var checkSum = computeCheckSum(bytes);
      var tableFields = sfntTable.fields;
      var checkSumAdjusted = false;
      for (var i$1 = 0;i$1 < tableFields.length; i$1 += 1) {
        if (tableFields[i$1].name === "head table") {
          tableFields[i$1].value.checkSumAdjustment = 2981146554 - checkSum;
          checkSumAdjusted = true;
          break;
        }
      }
      if (!checkSumAdjusted) {
        throw new Error("Could not find head table with checkSum to adjust.");
      }
      return sfntTable;
    }
    var sfnt = { make: makeSfntTable, fontToTable: fontToSfntTable, computeCheckSum };
    function searchTag(arr, tag) {
      var imin = 0;
      var imax = arr.length - 1;
      while (imin <= imax) {
        var imid = imin + imax >>> 1;
        var val = arr[imid].tag;
        if (val === tag) {
          return imid;
        } else if (val < tag) {
          imin = imid + 1;
        } else {
          imax = imid - 1;
        }
      }
      return -imin - 1;
    }
    function binSearch(arr, value) {
      var imin = 0;
      var imax = arr.length - 1;
      while (imin <= imax) {
        var imid = imin + imax >>> 1;
        var val = arr[imid];
        if (val === value) {
          return imid;
        } else if (val < value) {
          imin = imid + 1;
        } else {
          imax = imid - 1;
        }
      }
      return -imin - 1;
    }
    function searchRange(ranges, value) {
      var range;
      var imin = 0;
      var imax = ranges.length - 1;
      while (imin <= imax) {
        var imid = imin + imax >>> 1;
        range = ranges[imid];
        var start = range.start;
        if (start === value) {
          return range;
        } else if (start < value) {
          imin = imid + 1;
        } else {
          imax = imid - 1;
        }
      }
      if (imin > 0) {
        range = ranges[imin - 1];
        if (value > range.end) {
          return 0;
        }
        return range;
      }
    }
    function Layout(font, tableName) {
      this.font = font;
      this.tableName = tableName;
    }
    Layout.prototype = {
      searchTag,
      binSearch,
      getTable: function(create) {
        var layout = this.font.tables[this.tableName];
        if (!layout && create) {
          layout = this.font.tables[this.tableName] = this.createDefaultTable();
        }
        return layout;
      },
      getScriptNames: function() {
        var layout = this.getTable();
        if (!layout) {
          return [];
        }
        return layout.scripts.map(function(script) {
          return script.tag;
        });
      },
      getDefaultScriptName: function() {
        var layout = this.getTable();
        if (!layout) {
          return;
        }
        var hasLatn = false;
        for (var i = 0;i < layout.scripts.length; i++) {
          var name = layout.scripts[i].tag;
          if (name === "DFLT") {
            return name;
          }
          if (name === "latn") {
            hasLatn = true;
          }
        }
        if (hasLatn) {
          return "latn";
        }
      },
      getScriptTable: function(script, create) {
        var layout = this.getTable(create);
        if (layout) {
          script = script || "DFLT";
          var scripts = layout.scripts;
          var pos = searchTag(layout.scripts, script);
          if (pos >= 0) {
            return scripts[pos].script;
          } else if (create) {
            var scr = {
              tag: script,
              script: {
                defaultLangSys: { reserved: 0, reqFeatureIndex: 65535, featureIndexes: [] },
                langSysRecords: []
              }
            };
            scripts.splice(-1 - pos, 0, scr);
            return scr.script;
          }
        }
      },
      getLangSysTable: function(script, language, create) {
        var scriptTable = this.getScriptTable(script, create);
        if (scriptTable) {
          if (!language || language === "dflt" || language === "DFLT") {
            return scriptTable.defaultLangSys;
          }
          var pos = searchTag(scriptTable.langSysRecords, language);
          if (pos >= 0) {
            return scriptTable.langSysRecords[pos].langSys;
          } else if (create) {
            var langSysRecord = {
              tag: language,
              langSys: { reserved: 0, reqFeatureIndex: 65535, featureIndexes: [] }
            };
            scriptTable.langSysRecords.splice(-1 - pos, 0, langSysRecord);
            return langSysRecord.langSys;
          }
        }
      },
      getFeatureTable: function(script, language, feature, create) {
        var langSysTable = this.getLangSysTable(script, language, create);
        if (langSysTable) {
          var featureRecord;
          var featIndexes = langSysTable.featureIndexes;
          var allFeatures = this.font.tables[this.tableName].features;
          for (var i = 0;i < featIndexes.length; i++) {
            featureRecord = allFeatures[featIndexes[i]];
            if (featureRecord.tag === feature) {
              return featureRecord.feature;
            }
          }
          if (create) {
            var index = allFeatures.length;
            check.assert(index === 0 || feature >= allFeatures[index - 1].tag, "Features must be added in alphabetical order.");
            featureRecord = {
              tag: feature,
              feature: { params: 0, lookupListIndexes: [] }
            };
            allFeatures.push(featureRecord);
            featIndexes.push(index);
            return featureRecord.feature;
          }
        }
      },
      getLookupTables: function(script, language, feature, lookupType, create) {
        var featureTable = this.getFeatureTable(script, language, feature, create);
        var tables = [];
        if (featureTable) {
          var lookupTable;
          var lookupListIndexes = featureTable.lookupListIndexes;
          var allLookups = this.font.tables[this.tableName].lookups;
          for (var i = 0;i < lookupListIndexes.length; i++) {
            lookupTable = allLookups[lookupListIndexes[i]];
            if (lookupTable.lookupType === lookupType) {
              tables.push(lookupTable);
            }
          }
          if (tables.length === 0 && create) {
            lookupTable = {
              lookupType,
              lookupFlag: 0,
              subtables: [],
              markFilteringSet: undefined
            };
            var index = allLookups.length;
            allLookups.push(lookupTable);
            lookupListIndexes.push(index);
            return [lookupTable];
          }
        }
        return tables;
      },
      getGlyphClass: function(classDefTable, glyphIndex) {
        switch (classDefTable.format) {
          case 1:
            if (classDefTable.startGlyph <= glyphIndex && glyphIndex < classDefTable.startGlyph + classDefTable.classes.length) {
              return classDefTable.classes[glyphIndex - classDefTable.startGlyph];
            }
            return 0;
          case 2:
            var range = searchRange(classDefTable.ranges, glyphIndex);
            return range ? range.classId : 0;
        }
      },
      getCoverageIndex: function(coverageTable, glyphIndex) {
        switch (coverageTable.format) {
          case 1:
            var index = binSearch(coverageTable.glyphs, glyphIndex);
            return index >= 0 ? index : -1;
          case 2:
            var range = searchRange(coverageTable.ranges, glyphIndex);
            return range ? range.index + glyphIndex - range.start : -1;
        }
      },
      expandCoverage: function(coverageTable) {
        if (coverageTable.format === 1) {
          return coverageTable.glyphs;
        } else {
          var glyphs = [];
          var ranges = coverageTable.ranges;
          for (var i = 0;i < ranges.length; i++) {
            var range = ranges[i];
            var start = range.start;
            var end = range.end;
            for (var j = start;j <= end; j++) {
              glyphs.push(j);
            }
          }
          return glyphs;
        }
      }
    };
    function Position(font) {
      Layout.call(this, font, "gpos");
    }
    Position.prototype = Layout.prototype;
    Position.prototype.init = function() {
      var script = this.getDefaultScriptName();
      this.defaultKerningTables = this.getKerningTables(script);
    };
    Position.prototype.getKerningValue = function(kerningLookups, leftIndex, rightIndex) {
      for (var i = 0;i < kerningLookups.length; i++) {
        var subtables = kerningLookups[i].subtables;
        for (var j = 0;j < subtables.length; j++) {
          var subtable = subtables[j];
          var covIndex = this.getCoverageIndex(subtable.coverage, leftIndex);
          if (covIndex < 0) {
            continue;
          }
          switch (subtable.posFormat) {
            case 1:
              var pairSet = subtable.pairSets[covIndex];
              for (var k = 0;k < pairSet.length; k++) {
                var pair = pairSet[k];
                if (pair.secondGlyph === rightIndex) {
                  return pair.value1 && pair.value1.xAdvance || 0;
                }
              }
              break;
            case 2:
              var class1 = this.getGlyphClass(subtable.classDef1, leftIndex);
              var class2 = this.getGlyphClass(subtable.classDef2, rightIndex);
              var pair$1 = subtable.classRecords[class1][class2];
              return pair$1.value1 && pair$1.value1.xAdvance || 0;
          }
        }
      }
      return 0;
    };
    Position.prototype.getKerningTables = function(script, language) {
      if (this.font.tables.gpos) {
        return this.getLookupTables(script, language, "kern", 2);
      }
    };
    function Substitution(font) {
      Layout.call(this, font, "gsub");
    }
    function arraysEqual(ar1, ar2) {
      var n = ar1.length;
      if (n !== ar2.length) {
        return false;
      }
      for (var i = 0;i < n; i++) {
        if (ar1[i] !== ar2[i]) {
          return false;
        }
      }
      return true;
    }
    function getSubstFormat(lookupTable, format, defaultSubtable) {
      var subtables = lookupTable.subtables;
      for (var i = 0;i < subtables.length; i++) {
        var subtable = subtables[i];
        if (subtable.substFormat === format) {
          return subtable;
        }
      }
      if (defaultSubtable) {
        subtables.push(defaultSubtable);
        return defaultSubtable;
      }
      return;
    }
    Substitution.prototype = Layout.prototype;
    Substitution.prototype.createDefaultTable = function() {
      return {
        version: 1,
        scripts: [{
          tag: "DFLT",
          script: {
            defaultLangSys: { reserved: 0, reqFeatureIndex: 65535, featureIndexes: [] },
            langSysRecords: []
          }
        }],
        features: [],
        lookups: []
      };
    };
    Substitution.prototype.getSingle = function(feature, script, language) {
      var substitutions = [];
      var lookupTables = this.getLookupTables(script, language, feature, 1);
      for (var idx = 0;idx < lookupTables.length; idx++) {
        var subtables = lookupTables[idx].subtables;
        for (var i = 0;i < subtables.length; i++) {
          var subtable = subtables[i];
          var glyphs = this.expandCoverage(subtable.coverage);
          var j = undefined;
          if (subtable.substFormat === 1) {
            var delta = subtable.deltaGlyphId;
            for (j = 0;j < glyphs.length; j++) {
              var glyph = glyphs[j];
              substitutions.push({ sub: glyph, by: glyph + delta });
            }
          } else {
            var substitute = subtable.substitute;
            for (j = 0;j < glyphs.length; j++) {
              substitutions.push({ sub: glyphs[j], by: substitute[j] });
            }
          }
        }
      }
      return substitutions;
    };
    Substitution.prototype.getMultiple = function(feature, script, language) {
      var substitutions = [];
      var lookupTables = this.getLookupTables(script, language, feature, 2);
      for (var idx = 0;idx < lookupTables.length; idx++) {
        var subtables = lookupTables[idx].subtables;
        for (var i = 0;i < subtables.length; i++) {
          var subtable = subtables[i];
          var glyphs = this.expandCoverage(subtable.coverage);
          var j = undefined;
          for (j = 0;j < glyphs.length; j++) {
            var glyph = glyphs[j];
            var replacements = subtable.sequences[j];
            substitutions.push({ sub: glyph, by: replacements });
          }
        }
      }
      return substitutions;
    };
    Substitution.prototype.getAlternates = function(feature, script, language) {
      var alternates = [];
      var lookupTables = this.getLookupTables(script, language, feature, 3);
      for (var idx = 0;idx < lookupTables.length; idx++) {
        var subtables = lookupTables[idx].subtables;
        for (var i = 0;i < subtables.length; i++) {
          var subtable = subtables[i];
          var glyphs = this.expandCoverage(subtable.coverage);
          var alternateSets = subtable.alternateSets;
          for (var j = 0;j < glyphs.length; j++) {
            alternates.push({ sub: glyphs[j], by: alternateSets[j] });
          }
        }
      }
      return alternates;
    };
    Substitution.prototype.getLigatures = function(feature, script, language) {
      var ligatures = [];
      var lookupTables = this.getLookupTables(script, language, feature, 4);
      for (var idx = 0;idx < lookupTables.length; idx++) {
        var subtables = lookupTables[idx].subtables;
        for (var i = 0;i < subtables.length; i++) {
          var subtable = subtables[i];
          var glyphs = this.expandCoverage(subtable.coverage);
          var ligatureSets = subtable.ligatureSets;
          for (var j = 0;j < glyphs.length; j++) {
            var startGlyph = glyphs[j];
            var ligSet = ligatureSets[j];
            for (var k = 0;k < ligSet.length; k++) {
              var lig = ligSet[k];
              ligatures.push({
                sub: [startGlyph].concat(lig.components),
                by: lig.ligGlyph
              });
            }
          }
        }
      }
      return ligatures;
    };
    Substitution.prototype.addSingle = function(feature, substitution, script, language) {
      var lookupTable = this.getLookupTables(script, language, feature, 1, true)[0];
      var subtable = getSubstFormat(lookupTable, 2, {
        substFormat: 2,
        coverage: { format: 1, glyphs: [] },
        substitute: []
      });
      check.assert(subtable.coverage.format === 1, "Single: unable to modify coverage table format " + subtable.coverage.format);
      var coverageGlyph = substitution.sub;
      var pos = this.binSearch(subtable.coverage.glyphs, coverageGlyph);
      if (pos < 0) {
        pos = -1 - pos;
        subtable.coverage.glyphs.splice(pos, 0, coverageGlyph);
        subtable.substitute.splice(pos, 0, 0);
      }
      subtable.substitute[pos] = substitution.by;
    };
    Substitution.prototype.addMultiple = function(feature, substitution, script, language) {
      check.assert(substitution.by instanceof Array && substitution.by.length > 1, 'Multiple: "by" must be an array of two or more ids');
      var lookupTable = this.getLookupTables(script, language, feature, 2, true)[0];
      var subtable = getSubstFormat(lookupTable, 1, {
        substFormat: 1,
        coverage: { format: 1, glyphs: [] },
        sequences: []
      });
      check.assert(subtable.coverage.format === 1, "Multiple: unable to modify coverage table format " + subtable.coverage.format);
      var coverageGlyph = substitution.sub;
      var pos = this.binSearch(subtable.coverage.glyphs, coverageGlyph);
      if (pos < 0) {
        pos = -1 - pos;
        subtable.coverage.glyphs.splice(pos, 0, coverageGlyph);
        subtable.sequences.splice(pos, 0, 0);
      }
      subtable.sequences[pos] = substitution.by;
    };
    Substitution.prototype.addAlternate = function(feature, substitution, script, language) {
      var lookupTable = this.getLookupTables(script, language, feature, 3, true)[0];
      var subtable = getSubstFormat(lookupTable, 1, {
        substFormat: 1,
        coverage: { format: 1, glyphs: [] },
        alternateSets: []
      });
      check.assert(subtable.coverage.format === 1, "Alternate: unable to modify coverage table format " + subtable.coverage.format);
      var coverageGlyph = substitution.sub;
      var pos = this.binSearch(subtable.coverage.glyphs, coverageGlyph);
      if (pos < 0) {
        pos = -1 - pos;
        subtable.coverage.glyphs.splice(pos, 0, coverageGlyph);
        subtable.alternateSets.splice(pos, 0, 0);
      }
      subtable.alternateSets[pos] = substitution.by;
    };
    Substitution.prototype.addLigature = function(feature, ligature, script, language) {
      var lookupTable = this.getLookupTables(script, language, feature, 4, true)[0];
      var subtable = lookupTable.subtables[0];
      if (!subtable) {
        subtable = {
          substFormat: 1,
          coverage: { format: 1, glyphs: [] },
          ligatureSets: []
        };
        lookupTable.subtables[0] = subtable;
      }
      check.assert(subtable.coverage.format === 1, "Ligature: unable to modify coverage table format " + subtable.coverage.format);
      var coverageGlyph = ligature.sub[0];
      var ligComponents = ligature.sub.slice(1);
      var ligatureTable = {
        ligGlyph: ligature.by,
        components: ligComponents
      };
      var pos = this.binSearch(subtable.coverage.glyphs, coverageGlyph);
      if (pos >= 0) {
        var ligatureSet = subtable.ligatureSets[pos];
        for (var i = 0;i < ligatureSet.length; i++) {
          if (arraysEqual(ligatureSet[i].components, ligComponents)) {
            return;
          }
        }
        ligatureSet.push(ligatureTable);
      } else {
        pos = -1 - pos;
        subtable.coverage.glyphs.splice(pos, 0, coverageGlyph);
        subtable.ligatureSets.splice(pos, 0, [ligatureTable]);
      }
    };
    Substitution.prototype.getFeature = function(feature, script, language) {
      if (/ss\d\d/.test(feature)) {
        return this.getSingle(feature, script, language);
      }
      switch (feature) {
        case "aalt":
        case "salt":
          return this.getSingle(feature, script, language).concat(this.getAlternates(feature, script, language));
        case "dlig":
        case "liga":
        case "rlig":
          return this.getLigatures(feature, script, language);
        case "ccmp":
          return this.getMultiple(feature, script, language).concat(this.getLigatures(feature, script, language));
        case "stch":
          return this.getMultiple(feature, script, language);
      }
      return;
    };
    Substitution.prototype.add = function(feature, sub, script, language) {
      if (/ss\d\d/.test(feature)) {
        return this.addSingle(feature, sub, script, language);
      }
      switch (feature) {
        case "aalt":
        case "salt":
          if (typeof sub.by === "number") {
            return this.addSingle(feature, sub, script, language);
          }
          return this.addAlternate(feature, sub, script, language);
        case "dlig":
        case "liga":
        case "rlig":
          return this.addLigature(feature, sub, script, language);
        case "ccmp":
          if (sub.by instanceof Array) {
            return this.addMultiple(feature, sub, script, language);
          }
          return this.addLigature(feature, sub, script, language);
      }
      return;
    };
    function isBrowser() {
      return typeof window !== "undefined";
    }
    function nodeBufferToArrayBuffer(buffer) {
      var ab = new ArrayBuffer(buffer.length);
      var view = new Uint8Array(ab);
      for (var i = 0;i < buffer.length; ++i) {
        view[i] = buffer[i];
      }
      return ab;
    }
    function arrayBufferToNodeBuffer(ab) {
      var buffer = new Buffer(ab.byteLength);
      var view = new Uint8Array(ab);
      for (var i = 0;i < buffer.length; ++i) {
        buffer[i] = view[i];
      }
      return buffer;
    }
    function checkArgument(expression, message) {
      if (!expression) {
        throw message;
      }
    }
    function parseGlyphCoordinate(p, flag, previousValue, shortVectorBitMask, sameBitMask) {
      var v;
      if ((flag & shortVectorBitMask) > 0) {
        v = p.parseByte();
        if ((flag & sameBitMask) === 0) {
          v = -v;
        }
        v = previousValue + v;
      } else {
        if ((flag & sameBitMask) > 0) {
          v = previousValue;
        } else {
          v = previousValue + p.parseShort();
        }
      }
      return v;
    }
    function parseGlyph(glyph, data, start) {
      var p = new parse.Parser(data, start);
      glyph.numberOfContours = p.parseShort();
      glyph._xMin = p.parseShort();
      glyph._yMin = p.parseShort();
      glyph._xMax = p.parseShort();
      glyph._yMax = p.parseShort();
      var flags;
      var flag;
      if (glyph.numberOfContours > 0) {
        var endPointIndices = glyph.endPointIndices = [];
        for (var i = 0;i < glyph.numberOfContours; i += 1) {
          endPointIndices.push(p.parseUShort());
        }
        glyph.instructionLength = p.parseUShort();
        glyph.instructions = [];
        for (var i$1 = 0;i$1 < glyph.instructionLength; i$1 += 1) {
          glyph.instructions.push(p.parseByte());
        }
        var numberOfCoordinates = endPointIndices[endPointIndices.length - 1] + 1;
        flags = [];
        for (var i$2 = 0;i$2 < numberOfCoordinates; i$2 += 1) {
          flag = p.parseByte();
          flags.push(flag);
          if ((flag & 8) > 0) {
            var repeatCount = p.parseByte();
            for (var j = 0;j < repeatCount; j += 1) {
              flags.push(flag);
              i$2 += 1;
            }
          }
        }
        check.argument(flags.length === numberOfCoordinates, "Bad flags.");
        if (endPointIndices.length > 0) {
          var points = [];
          var point;
          if (numberOfCoordinates > 0) {
            for (var i$3 = 0;i$3 < numberOfCoordinates; i$3 += 1) {
              flag = flags[i$3];
              point = {};
              point.onCurve = !!(flag & 1);
              point.lastPointOfContour = endPointIndices.indexOf(i$3) >= 0;
              points.push(point);
            }
            var px = 0;
            for (var i$4 = 0;i$4 < numberOfCoordinates; i$4 += 1) {
              flag = flags[i$4];
              point = points[i$4];
              point.x = parseGlyphCoordinate(p, flag, px, 2, 16);
              px = point.x;
            }
            var py = 0;
            for (var i$5 = 0;i$5 < numberOfCoordinates; i$5 += 1) {
              flag = flags[i$5];
              point = points[i$5];
              point.y = parseGlyphCoordinate(p, flag, py, 4, 32);
              py = point.y;
            }
          }
          glyph.points = points;
        } else {
          glyph.points = [];
        }
      } else if (glyph.numberOfContours === 0) {
        glyph.points = [];
      } else {
        glyph.isComposite = true;
        glyph.points = [];
        glyph.components = [];
        var moreComponents = true;
        while (moreComponents) {
          flags = p.parseUShort();
          var component = {
            glyphIndex: p.parseUShort(),
            xScale: 1,
            scale01: 0,
            scale10: 0,
            yScale: 1,
            dx: 0,
            dy: 0
          };
          if ((flags & 1) > 0) {
            if ((flags & 2) > 0) {
              component.dx = p.parseShort();
              component.dy = p.parseShort();
            } else {
              component.matchedPoints = [p.parseUShort(), p.parseUShort()];
            }
          } else {
            if ((flags & 2) > 0) {
              component.dx = p.parseChar();
              component.dy = p.parseChar();
            } else {
              component.matchedPoints = [p.parseByte(), p.parseByte()];
            }
          }
          if ((flags & 8) > 0) {
            component.xScale = component.yScale = p.parseF2Dot14();
          } else if ((flags & 64) > 0) {
            component.xScale = p.parseF2Dot14();
            component.yScale = p.parseF2Dot14();
          } else if ((flags & 128) > 0) {
            component.xScale = p.parseF2Dot14();
            component.scale01 = p.parseF2Dot14();
            component.scale10 = p.parseF2Dot14();
            component.yScale = p.parseF2Dot14();
          }
          glyph.components.push(component);
          moreComponents = !!(flags & 32);
        }
        if (flags & 256) {
          glyph.instructionLength = p.parseUShort();
          glyph.instructions = [];
          for (var i$6 = 0;i$6 < glyph.instructionLength; i$6 += 1) {
            glyph.instructions.push(p.parseByte());
          }
        }
      }
    }
    function transformPoints(points, transform) {
      var newPoints = [];
      for (var i = 0;i < points.length; i += 1) {
        var pt = points[i];
        var newPt = {
          x: transform.xScale * pt.x + transform.scale01 * pt.y + transform.dx,
          y: transform.scale10 * pt.x + transform.yScale * pt.y + transform.dy,
          onCurve: pt.onCurve,
          lastPointOfContour: pt.lastPointOfContour
        };
        newPoints.push(newPt);
      }
      return newPoints;
    }
    function getContours(points) {
      var contours = [];
      var currentContour = [];
      for (var i = 0;i < points.length; i += 1) {
        var pt = points[i];
        currentContour.push(pt);
        if (pt.lastPointOfContour) {
          contours.push(currentContour);
          currentContour = [];
        }
      }
      check.argument(currentContour.length === 0, "There are still points left in the current contour.");
      return contours;
    }
    function getPath(points) {
      var p = new Path;
      if (!points) {
        return p;
      }
      var contours = getContours(points);
      for (var contourIndex = 0;contourIndex < contours.length; ++contourIndex) {
        var contour = contours[contourIndex];
        var prev = null;
        var curr = contour[contour.length - 1];
        var next = contour[0];
        if (curr.onCurve) {
          p.moveTo(curr.x, curr.y);
        } else {
          if (next.onCurve) {
            p.moveTo(next.x, next.y);
          } else {
            var start = { x: (curr.x + next.x) * 0.5, y: (curr.y + next.y) * 0.5 };
            p.moveTo(start.x, start.y);
          }
        }
        for (var i = 0;i < contour.length; ++i) {
          prev = curr;
          curr = next;
          next = contour[(i + 1) % contour.length];
          if (curr.onCurve) {
            p.lineTo(curr.x, curr.y);
          } else {
            var prev2 = prev;
            var next2 = next;
            if (!prev.onCurve) {
              prev2 = { x: (curr.x + prev.x) * 0.5, y: (curr.y + prev.y) * 0.5 };
            }
            if (!next.onCurve) {
              next2 = { x: (curr.x + next.x) * 0.5, y: (curr.y + next.y) * 0.5 };
            }
            p.quadraticCurveTo(curr.x, curr.y, next2.x, next2.y);
          }
        }
        p.closePath();
      }
      return p;
    }
    function buildPath(glyphs, glyph) {
      if (glyph.isComposite) {
        for (var j = 0;j < glyph.components.length; j += 1) {
          var component = glyph.components[j];
          var componentGlyph = glyphs.get(component.glyphIndex);
          componentGlyph.getPath();
          if (componentGlyph.points) {
            var transformedPoints = undefined;
            if (component.matchedPoints === undefined) {
              transformedPoints = transformPoints(componentGlyph.points, component);
            } else {
              if (component.matchedPoints[0] > glyph.points.length - 1 || component.matchedPoints[1] > componentGlyph.points.length - 1) {
                throw Error("Matched points out of range in " + glyph.name);
              }
              var firstPt = glyph.points[component.matchedPoints[0]];
              var secondPt = componentGlyph.points[component.matchedPoints[1]];
              var transform = {
                xScale: component.xScale,
                scale01: component.scale01,
                scale10: component.scale10,
                yScale: component.yScale,
                dx: 0,
                dy: 0
              };
              secondPt = transformPoints([secondPt], transform)[0];
              transform.dx = firstPt.x - secondPt.x;
              transform.dy = firstPt.y - secondPt.y;
              transformedPoints = transformPoints(componentGlyph.points, transform);
            }
            glyph.points = glyph.points.concat(transformedPoints);
          }
        }
      }
      return getPath(glyph.points);
    }
    function parseGlyfTableAll(data, start, loca, font) {
      var glyphs = new glyphset.GlyphSet(font);
      for (var i = 0;i < loca.length - 1; i += 1) {
        var offset = loca[i];
        var nextOffset = loca[i + 1];
        if (offset !== nextOffset) {
          glyphs.push(i, glyphset.ttfGlyphLoader(font, i, parseGlyph, data, start + offset, buildPath));
        } else {
          glyphs.push(i, glyphset.glyphLoader(font, i));
        }
      }
      return glyphs;
    }
    function parseGlyfTableOnLowMemory(data, start, loca, font) {
      var glyphs = new glyphset.GlyphSet(font);
      font._push = function(i) {
        var offset = loca[i];
        var nextOffset = loca[i + 1];
        if (offset !== nextOffset) {
          glyphs.push(i, glyphset.ttfGlyphLoader(font, i, parseGlyph, data, start + offset, buildPath));
        } else {
          glyphs.push(i, glyphset.glyphLoader(font, i));
        }
      };
      return glyphs;
    }
    function parseGlyfTable(data, start, loca, font, opt) {
      if (opt.lowMemory) {
        return parseGlyfTableOnLowMemory(data, start, loca, font);
      } else {
        return parseGlyfTableAll(data, start, loca, font);
      }
    }
    var glyf = { getPath, parse: parseGlyfTable };
    var instructionTable;
    var exec;
    var execGlyph;
    var execComponent;
    function Hinting(font) {
      this.font = font;
      this.getCommands = function(hPoints) {
        return glyf.getPath(hPoints).commands;
      };
      this._fpgmState = this._prepState = undefined;
      this._errorState = 0;
    }
    function roundOff(v) {
      return v;
    }
    function roundToGrid(v) {
      return Math.sign(v) * Math.round(Math.abs(v));
    }
    function roundToDoubleGrid(v) {
      return Math.sign(v) * Math.round(Math.abs(v * 2)) / 2;
    }
    function roundToHalfGrid(v) {
      return Math.sign(v) * (Math.round(Math.abs(v) + 0.5) - 0.5);
    }
    function roundUpToGrid(v) {
      return Math.sign(v) * Math.ceil(Math.abs(v));
    }
    function roundDownToGrid(v) {
      return Math.sign(v) * Math.floor(Math.abs(v));
    }
    var roundSuper = function(v) {
      var period = this.srPeriod;
      var phase = this.srPhase;
      var threshold = this.srThreshold;
      var sign = 1;
      if (v < 0) {
        v = -v;
        sign = -1;
      }
      v += threshold - phase;
      v = Math.trunc(v / period) * period;
      v += phase;
      if (v < 0) {
        return phase * sign;
      }
      return v * sign;
    };
    var xUnitVector = {
      x: 1,
      y: 0,
      axis: "x",
      distance: function(p1, p2, o1, o2) {
        return (o1 ? p1.xo : p1.x) - (o2 ? p2.xo : p2.x);
      },
      interpolate: function(p, rp1, rp2, pv) {
        var do1;
        var do2;
        var doa1;
        var doa2;
        var dm1;
        var dm2;
        var dt;
        if (!pv || pv === this) {
          do1 = p.xo - rp1.xo;
          do2 = p.xo - rp2.xo;
          dm1 = rp1.x - rp1.xo;
          dm2 = rp2.x - rp2.xo;
          doa1 = Math.abs(do1);
          doa2 = Math.abs(do2);
          dt = doa1 + doa2;
          if (dt === 0) {
            p.x = p.xo + (dm1 + dm2) / 2;
            return;
          }
          p.x = p.xo + (dm1 * doa2 + dm2 * doa1) / dt;
          return;
        }
        do1 = pv.distance(p, rp1, true, true);
        do2 = pv.distance(p, rp2, true, true);
        dm1 = pv.distance(rp1, rp1, false, true);
        dm2 = pv.distance(rp2, rp2, false, true);
        doa1 = Math.abs(do1);
        doa2 = Math.abs(do2);
        dt = doa1 + doa2;
        if (dt === 0) {
          xUnitVector.setRelative(p, p, (dm1 + dm2) / 2, pv, true);
          return;
        }
        xUnitVector.setRelative(p, p, (dm1 * doa2 + dm2 * doa1) / dt, pv, true);
      },
      normalSlope: Number.NEGATIVE_INFINITY,
      setRelative: function(p, rp, d, pv, org) {
        if (!pv || pv === this) {
          p.x = (org ? rp.xo : rp.x) + d;
          return;
        }
        var rpx = org ? rp.xo : rp.x;
        var rpy = org ? rp.yo : rp.y;
        var rpdx = rpx + d * pv.x;
        var rpdy = rpy + d * pv.y;
        p.x = rpdx + (p.y - rpdy) / pv.normalSlope;
      },
      slope: 0,
      touch: function(p) {
        p.xTouched = true;
      },
      touched: function(p) {
        return p.xTouched;
      },
      untouch: function(p) {
        p.xTouched = false;
      }
    };
    var yUnitVector = {
      x: 0,
      y: 1,
      axis: "y",
      distance: function(p1, p2, o1, o2) {
        return (o1 ? p1.yo : p1.y) - (o2 ? p2.yo : p2.y);
      },
      interpolate: function(p, rp1, rp2, pv) {
        var do1;
        var do2;
        var doa1;
        var doa2;
        var dm1;
        var dm2;
        var dt;
        if (!pv || pv === this) {
          do1 = p.yo - rp1.yo;
          do2 = p.yo - rp2.yo;
          dm1 = rp1.y - rp1.yo;
          dm2 = rp2.y - rp2.yo;
          doa1 = Math.abs(do1);
          doa2 = Math.abs(do2);
          dt = doa1 + doa2;
          if (dt === 0) {
            p.y = p.yo + (dm1 + dm2) / 2;
            return;
          }
          p.y = p.yo + (dm1 * doa2 + dm2 * doa1) / dt;
          return;
        }
        do1 = pv.distance(p, rp1, true, true);
        do2 = pv.distance(p, rp2, true, true);
        dm1 = pv.distance(rp1, rp1, false, true);
        dm2 = pv.distance(rp2, rp2, false, true);
        doa1 = Math.abs(do1);
        doa2 = Math.abs(do2);
        dt = doa1 + doa2;
        if (dt === 0) {
          yUnitVector.setRelative(p, p, (dm1 + dm2) / 2, pv, true);
          return;
        }
        yUnitVector.setRelative(p, p, (dm1 * doa2 + dm2 * doa1) / dt, pv, true);
      },
      normalSlope: 0,
      setRelative: function(p, rp, d, pv, org) {
        if (!pv || pv === this) {
          p.y = (org ? rp.yo : rp.y) + d;
          return;
        }
        var rpx = org ? rp.xo : rp.x;
        var rpy = org ? rp.yo : rp.y;
        var rpdx = rpx + d * pv.x;
        var rpdy = rpy + d * pv.y;
        p.y = rpdy + pv.normalSlope * (p.x - rpdx);
      },
      slope: Number.POSITIVE_INFINITY,
      touch: function(p) {
        p.yTouched = true;
      },
      touched: function(p) {
        return p.yTouched;
      },
      untouch: function(p) {
        p.yTouched = false;
      }
    };
    Object.freeze(xUnitVector);
    Object.freeze(yUnitVector);
    function UnitVector(x, y) {
      this.x = x;
      this.y = y;
      this.axis = undefined;
      this.slope = y / x;
      this.normalSlope = -x / y;
      Object.freeze(this);
    }
    UnitVector.prototype.distance = function(p1, p2, o1, o2) {
      return this.x * xUnitVector.distance(p1, p2, o1, o2) + this.y * yUnitVector.distance(p1, p2, o1, o2);
    };
    UnitVector.prototype.interpolate = function(p, rp1, rp2, pv) {
      var dm1;
      var dm2;
      var do1;
      var do2;
      var doa1;
      var doa2;
      var dt;
      do1 = pv.distance(p, rp1, true, true);
      do2 = pv.distance(p, rp2, true, true);
      dm1 = pv.distance(rp1, rp1, false, true);
      dm2 = pv.distance(rp2, rp2, false, true);
      doa1 = Math.abs(do1);
      doa2 = Math.abs(do2);
      dt = doa1 + doa2;
      if (dt === 0) {
        this.setRelative(p, p, (dm1 + dm2) / 2, pv, true);
        return;
      }
      this.setRelative(p, p, (dm1 * doa2 + dm2 * doa1) / dt, pv, true);
    };
    UnitVector.prototype.setRelative = function(p, rp, d, pv, org) {
      pv = pv || this;
      var rpx = org ? rp.xo : rp.x;
      var rpy = org ? rp.yo : rp.y;
      var rpdx = rpx + d * pv.x;
      var rpdy = rpy + d * pv.y;
      var pvns = pv.normalSlope;
      var fvs = this.slope;
      var px = p.x;
      var py = p.y;
      p.x = (fvs * px - pvns * rpdx + rpdy - py) / (fvs - pvns);
      p.y = fvs * (p.x - px) + py;
    };
    UnitVector.prototype.touch = function(p) {
      p.xTouched = true;
      p.yTouched = true;
    };
    function getUnitVector(x, y) {
      var d = Math.sqrt(x * x + y * y);
      x /= d;
      y /= d;
      if (x === 1 && y === 0) {
        return xUnitVector;
      } else if (x === 0 && y === 1) {
        return yUnitVector;
      } else {
        return new UnitVector(x, y);
      }
    }
    function HPoint(x, y, lastPointOfContour, onCurve) {
      this.x = this.xo = Math.round(x * 64) / 64;
      this.y = this.yo = Math.round(y * 64) / 64;
      this.lastPointOfContour = lastPointOfContour;
      this.onCurve = onCurve;
      this.prevPointOnContour = undefined;
      this.nextPointOnContour = undefined;
      this.xTouched = false;
      this.yTouched = false;
      Object.preventExtensions(this);
    }
    HPoint.prototype.nextTouched = function(v) {
      var p = this.nextPointOnContour;
      while (!v.touched(p) && p !== this) {
        p = p.nextPointOnContour;
      }
      return p;
    };
    HPoint.prototype.prevTouched = function(v) {
      var p = this.prevPointOnContour;
      while (!v.touched(p) && p !== this) {
        p = p.prevPointOnContour;
      }
      return p;
    };
    var HPZero = Object.freeze(new HPoint(0, 0));
    var defaultState = {
      cvCutIn: 17 / 16,
      deltaBase: 9,
      deltaShift: 0.125,
      loop: 1,
      minDis: 1,
      autoFlip: true
    };
    function State(env, prog) {
      this.env = env;
      this.stack = [];
      this.prog = prog;
      switch (env) {
        case "glyf":
          this.zp0 = this.zp1 = this.zp2 = 1;
          this.rp0 = this.rp1 = this.rp2 = 0;
        case "prep":
          this.fv = this.pv = this.dpv = xUnitVector;
          this.round = roundToGrid;
      }
    }
    Hinting.prototype.exec = function(glyph, ppem) {
      if (typeof ppem !== "number") {
        throw new Error("Point size is not a number!");
      }
      if (this._errorState > 2) {
        return;
      }
      var font = this.font;
      var prepState = this._prepState;
      if (!prepState || prepState.ppem !== ppem) {
        var fpgmState = this._fpgmState;
        if (!fpgmState) {
          State.prototype = defaultState;
          fpgmState = this._fpgmState = new State("fpgm", font.tables.fpgm);
          fpgmState.funcs = [];
          fpgmState.font = font;
          if (exports2.DEBUG) {
            console.log("---EXEC FPGM---");
            fpgmState.step = -1;
          }
          try {
            exec(fpgmState);
          } catch (e) {
            console.log("Hinting error in FPGM:" + e);
            this._errorState = 3;
            return;
          }
        }
        State.prototype = fpgmState;
        prepState = this._prepState = new State("prep", font.tables.prep);
        prepState.ppem = ppem;
        var oCvt = font.tables.cvt;
        if (oCvt) {
          var cvt = prepState.cvt = new Array(oCvt.length);
          var scale = ppem / font.unitsPerEm;
          for (var c = 0;c < oCvt.length; c++) {
            cvt[c] = oCvt[c] * scale;
          }
        } else {
          prepState.cvt = [];
        }
        if (exports2.DEBUG) {
          console.log("---EXEC PREP---");
          prepState.step = -1;
        }
        try {
          exec(prepState);
        } catch (e) {
          if (this._errorState < 2) {
            console.log("Hinting error in PREP:" + e);
          }
          this._errorState = 2;
        }
      }
      if (this._errorState > 1) {
        return;
      }
      try {
        return execGlyph(glyph, prepState);
      } catch (e) {
        if (this._errorState < 1) {
          console.log("Hinting error:" + e);
          console.log("Note: further hinting errors are silenced");
        }
        this._errorState = 1;
        return;
      }
    };
    execGlyph = function(glyph, prepState) {
      var xScale = prepState.ppem / prepState.font.unitsPerEm;
      var yScale = xScale;
      var components = glyph.components;
      var contours;
      var gZone;
      var state;
      State.prototype = prepState;
      if (!components) {
        state = new State("glyf", glyph.instructions);
        if (exports2.DEBUG) {
          console.log("---EXEC GLYPH---");
          state.step = -1;
        }
        execComponent(glyph, state, xScale, yScale);
        gZone = state.gZone;
      } else {
        var font = prepState.font;
        gZone = [];
        contours = [];
        for (var i = 0;i < components.length; i++) {
          var c = components[i];
          var cg = font.glyphs.get(c.glyphIndex);
          state = new State("glyf", cg.instructions);
          if (exports2.DEBUG) {
            console.log("---EXEC COMP " + i + "---");
            state.step = -1;
          }
          execComponent(cg, state, xScale, yScale);
          var dx = Math.round(c.dx * xScale);
          var dy = Math.round(c.dy * yScale);
          var gz = state.gZone;
          var cc = state.contours;
          for (var pi = 0;pi < gz.length; pi++) {
            var p = gz[pi];
            p.xTouched = p.yTouched = false;
            p.xo = p.x = p.x + dx;
            p.yo = p.y = p.y + dy;
          }
          var gLen = gZone.length;
          gZone.push.apply(gZone, gz);
          for (var j = 0;j < cc.length; j++) {
            contours.push(cc[j] + gLen);
          }
        }
        if (glyph.instructions && !state.inhibitGridFit) {
          state = new State("glyf", glyph.instructions);
          state.gZone = state.z0 = state.z1 = state.z2 = gZone;
          state.contours = contours;
          gZone.push(new HPoint(0, 0), new HPoint(Math.round(glyph.advanceWidth * xScale), 0));
          if (exports2.DEBUG) {
            console.log("---EXEC COMPOSITE---");
            state.step = -1;
          }
          exec(state);
          gZone.length -= 2;
        }
      }
      return gZone;
    };
    execComponent = function(glyph, state, xScale, yScale) {
      var points = glyph.points || [];
      var pLen = points.length;
      var gZone = state.gZone = state.z0 = state.z1 = state.z2 = [];
      var contours = state.contours = [];
      var cp;
      for (var i = 0;i < pLen; i++) {
        cp = points[i];
        gZone[i] = new HPoint(cp.x * xScale, cp.y * yScale, cp.lastPointOfContour, cp.onCurve);
      }
      var sp;
      var np;
      for (var i$1 = 0;i$1 < pLen; i$1++) {
        cp = gZone[i$1];
        if (!sp) {
          sp = cp;
          contours.push(i$1);
        }
        if (cp.lastPointOfContour) {
          cp.nextPointOnContour = sp;
          sp.prevPointOnContour = cp;
          sp = undefined;
        } else {
          np = gZone[i$1 + 1];
          cp.nextPointOnContour = np;
          np.prevPointOnContour = cp;
        }
      }
      if (state.inhibitGridFit) {
        return;
      }
      if (exports2.DEBUG) {
        console.log("PROCESSING GLYPH", state.stack);
        for (var i$2 = 0;i$2 < pLen; i$2++) {
          console.log(i$2, gZone[i$2].x, gZone[i$2].y);
        }
      }
      gZone.push(new HPoint(0, 0), new HPoint(Math.round(glyph.advanceWidth * xScale), 0));
      exec(state);
      gZone.length -= 2;
      if (exports2.DEBUG) {
        console.log("FINISHED GLYPH", state.stack);
        for (var i$3 = 0;i$3 < pLen; i$3++) {
          console.log(i$3, gZone[i$3].x, gZone[i$3].y);
        }
      }
    };
    exec = function(state) {
      var prog = state.prog;
      if (!prog) {
        return;
      }
      var pLen = prog.length;
      var ins;
      for (state.ip = 0;state.ip < pLen; state.ip++) {
        if (exports2.DEBUG) {
          state.step++;
        }
        ins = instructionTable[prog[state.ip]];
        if (!ins) {
          throw new Error("unknown instruction: 0x" + Number(prog[state.ip]).toString(16));
        }
        ins(state);
      }
    };
    function initTZone(state) {
      var tZone = state.tZone = new Array(state.gZone.length);
      for (var i = 0;i < tZone.length; i++) {
        tZone[i] = new HPoint(0, 0);
      }
    }
    function skip(state, handleElse) {
      var prog = state.prog;
      var ip = state.ip;
      var nesting = 1;
      var ins;
      do {
        ins = prog[++ip];
        if (ins === 88) {
          nesting++;
        } else if (ins === 89) {
          nesting--;
        } else if (ins === 64) {
          ip += prog[ip + 1] + 1;
        } else if (ins === 65) {
          ip += 2 * prog[ip + 1] + 1;
        } else if (ins >= 176 && ins <= 183) {
          ip += ins - 176 + 1;
        } else if (ins >= 184 && ins <= 191) {
          ip += (ins - 184 + 1) * 2;
        } else if (handleElse && nesting === 1 && ins === 27) {
          break;
        }
      } while (nesting > 0);
      state.ip = ip;
    }
    function SVTCA(v, state) {
      if (exports2.DEBUG) {
        console.log(state.step, "SVTCA[" + v.axis + "]");
      }
      state.fv = state.pv = state.dpv = v;
    }
    function SPVTCA(v, state) {
      if (exports2.DEBUG) {
        console.log(state.step, "SPVTCA[" + v.axis + "]");
      }
      state.pv = state.dpv = v;
    }
    function SFVTCA(v, state) {
      if (exports2.DEBUG) {
        console.log(state.step, "SFVTCA[" + v.axis + "]");
      }
      state.fv = v;
    }
    function SPVTL(a, state) {
      var stack = state.stack;
      var p2i = stack.pop();
      var p1i = stack.pop();
      var p2 = state.z2[p2i];
      var p1 = state.z1[p1i];
      if (exports2.DEBUG) {
        console.log("SPVTL[" + a + "]", p2i, p1i);
      }
      var dx;
      var dy;
      if (!a) {
        dx = p1.x - p2.x;
        dy = p1.y - p2.y;
      } else {
        dx = p2.y - p1.y;
        dy = p1.x - p2.x;
      }
      state.pv = state.dpv = getUnitVector(dx, dy);
    }
    function SFVTL(a, state) {
      var stack = state.stack;
      var p2i = stack.pop();
      var p1i = stack.pop();
      var p2 = state.z2[p2i];
      var p1 = state.z1[p1i];
      if (exports2.DEBUG) {
        console.log("SFVTL[" + a + "]", p2i, p1i);
      }
      var dx;
      var dy;
      if (!a) {
        dx = p1.x - p2.x;
        dy = p1.y - p2.y;
      } else {
        dx = p2.y - p1.y;
        dy = p1.x - p2.x;
      }
      state.fv = getUnitVector(dx, dy);
    }
    function SPVFS(state) {
      var stack = state.stack;
      var y = stack.pop();
      var x = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SPVFS[]", y, x);
      }
      state.pv = state.dpv = getUnitVector(x, y);
    }
    function SFVFS(state) {
      var stack = state.stack;
      var y = stack.pop();
      var x = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SPVFS[]", y, x);
      }
      state.fv = getUnitVector(x, y);
    }
    function GPV(state) {
      var stack = state.stack;
      var pv = state.pv;
      if (exports2.DEBUG) {
        console.log(state.step, "GPV[]");
      }
      stack.push(pv.x * 16384);
      stack.push(pv.y * 16384);
    }
    function GFV(state) {
      var stack = state.stack;
      var fv = state.fv;
      if (exports2.DEBUG) {
        console.log(state.step, "GFV[]");
      }
      stack.push(fv.x * 16384);
      stack.push(fv.y * 16384);
    }
    function SFVTPV(state) {
      state.fv = state.pv;
      if (exports2.DEBUG) {
        console.log(state.step, "SFVTPV[]");
      }
    }
    function ISECT(state) {
      var stack = state.stack;
      var pa0i = stack.pop();
      var pa1i = stack.pop();
      var pb0i = stack.pop();
      var pb1i = stack.pop();
      var pi = stack.pop();
      var z0 = state.z0;
      var z1 = state.z1;
      var pa0 = z0[pa0i];
      var pa1 = z0[pa1i];
      var pb0 = z1[pb0i];
      var pb1 = z1[pb1i];
      var p = state.z2[pi];
      if (exports2.DEBUG) {
        console.log("ISECT[], ", pa0i, pa1i, pb0i, pb1i, pi);
      }
      var x1 = pa0.x;
      var y1 = pa0.y;
      var x2 = pa1.x;
      var y2 = pa1.y;
      var x3 = pb0.x;
      var y3 = pb0.y;
      var x4 = pb1.x;
      var y4 = pb1.y;
      var div = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
      var f1 = x1 * y2 - y1 * x2;
      var f2 = x3 * y4 - y3 * x4;
      p.x = (f1 * (x3 - x4) - f2 * (x1 - x2)) / div;
      p.y = (f1 * (y3 - y4) - f2 * (y1 - y2)) / div;
    }
    function SRP0(state) {
      state.rp0 = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SRP0[]", state.rp0);
      }
    }
    function SRP1(state) {
      state.rp1 = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SRP1[]", state.rp1);
      }
    }
    function SRP2(state) {
      state.rp2 = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SRP2[]", state.rp2);
      }
    }
    function SZP0(state) {
      var n = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SZP0[]", n);
      }
      state.zp0 = n;
      switch (n) {
        case 0:
          if (!state.tZone) {
            initTZone(state);
          }
          state.z0 = state.tZone;
          break;
        case 1:
          state.z0 = state.gZone;
          break;
        default:
          throw new Error("Invalid zone pointer");
      }
    }
    function SZP1(state) {
      var n = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SZP1[]", n);
      }
      state.zp1 = n;
      switch (n) {
        case 0:
          if (!state.tZone) {
            initTZone(state);
          }
          state.z1 = state.tZone;
          break;
        case 1:
          state.z1 = state.gZone;
          break;
        default:
          throw new Error("Invalid zone pointer");
      }
    }
    function SZP2(state) {
      var n = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SZP2[]", n);
      }
      state.zp2 = n;
      switch (n) {
        case 0:
          if (!state.tZone) {
            initTZone(state);
          }
          state.z2 = state.tZone;
          break;
        case 1:
          state.z2 = state.gZone;
          break;
        default:
          throw new Error("Invalid zone pointer");
      }
    }
    function SZPS(state) {
      var n = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SZPS[]", n);
      }
      state.zp0 = state.zp1 = state.zp2 = n;
      switch (n) {
        case 0:
          if (!state.tZone) {
            initTZone(state);
          }
          state.z0 = state.z1 = state.z2 = state.tZone;
          break;
        case 1:
          state.z0 = state.z1 = state.z2 = state.gZone;
          break;
        default:
          throw new Error("Invalid zone pointer");
      }
    }
    function SLOOP(state) {
      state.loop = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SLOOP[]", state.loop);
      }
    }
    function RTG(state) {
      if (exports2.DEBUG) {
        console.log(state.step, "RTG[]");
      }
      state.round = roundToGrid;
    }
    function RTHG(state) {
      if (exports2.DEBUG) {
        console.log(state.step, "RTHG[]");
      }
      state.round = roundToHalfGrid;
    }
    function SMD(state) {
      var d = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SMD[]", d);
      }
      state.minDis = d / 64;
    }
    function ELSE(state) {
      if (exports2.DEBUG) {
        console.log(state.step, "ELSE[]");
      }
      skip(state, false);
    }
    function JMPR(state) {
      var o = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "JMPR[]", o);
      }
      state.ip += o - 1;
    }
    function SCVTCI(state) {
      var n = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SCVTCI[]", n);
      }
      state.cvCutIn = n / 64;
    }
    function DUP(state) {
      var stack = state.stack;
      if (exports2.DEBUG) {
        console.log(state.step, "DUP[]");
      }
      stack.push(stack[stack.length - 1]);
    }
    function POP(state) {
      if (exports2.DEBUG) {
        console.log(state.step, "POP[]");
      }
      state.stack.pop();
    }
    function CLEAR(state) {
      if (exports2.DEBUG) {
        console.log(state.step, "CLEAR[]");
      }
      state.stack.length = 0;
    }
    function SWAP(state) {
      var stack = state.stack;
      var a = stack.pop();
      var b = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SWAP[]");
      }
      stack.push(a);
      stack.push(b);
    }
    function DEPTH(state) {
      var stack = state.stack;
      if (exports2.DEBUG) {
        console.log(state.step, "DEPTH[]");
      }
      stack.push(stack.length);
    }
    function LOOPCALL(state) {
      var stack = state.stack;
      var fn = stack.pop();
      var c = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "LOOPCALL[]", fn, c);
      }
      var cip = state.ip;
      var cprog = state.prog;
      state.prog = state.funcs[fn];
      for (var i = 0;i < c; i++) {
        exec(state);
        if (exports2.DEBUG) {
          console.log(++state.step, i + 1 < c ? "next loopcall" : "done loopcall", i);
        }
      }
      state.ip = cip;
      state.prog = cprog;
    }
    function CALL(state) {
      var fn = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "CALL[]", fn);
      }
      var cip = state.ip;
      var cprog = state.prog;
      state.prog = state.funcs[fn];
      exec(state);
      state.ip = cip;
      state.prog = cprog;
      if (exports2.DEBUG) {
        console.log(++state.step, "returning from", fn);
      }
    }
    function CINDEX(state) {
      var stack = state.stack;
      var k = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "CINDEX[]", k);
      }
      stack.push(stack[stack.length - k]);
    }
    function MINDEX(state) {
      var stack = state.stack;
      var k = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "MINDEX[]", k);
      }
      stack.push(stack.splice(stack.length - k, 1)[0]);
    }
    function FDEF(state) {
      if (state.env !== "fpgm") {
        throw new Error("FDEF not allowed here");
      }
      var stack = state.stack;
      var prog = state.prog;
      var ip = state.ip;
      var fn = stack.pop();
      var ipBegin = ip;
      if (exports2.DEBUG) {
        console.log(state.step, "FDEF[]", fn);
      }
      while (prog[++ip] !== 45) {}
      state.ip = ip;
      state.funcs[fn] = prog.slice(ipBegin + 1, ip);
    }
    function MDAP(round, state) {
      var pi = state.stack.pop();
      var p = state.z0[pi];
      var fv = state.fv;
      var pv = state.pv;
      if (exports2.DEBUG) {
        console.log(state.step, "MDAP[" + round + "]", pi);
      }
      var d = pv.distance(p, HPZero);
      if (round) {
        d = state.round(d);
      }
      fv.setRelative(p, HPZero, d, pv);
      fv.touch(p);
      state.rp0 = state.rp1 = pi;
    }
    function IUP(v, state) {
      var z2 = state.z2;
      var pLen = z2.length - 2;
      var cp;
      var pp;
      var np;
      if (exports2.DEBUG) {
        console.log(state.step, "IUP[" + v.axis + "]");
      }
      for (var i = 0;i < pLen; i++) {
        cp = z2[i];
        if (v.touched(cp)) {
          continue;
        }
        pp = cp.prevTouched(v);
        if (pp === cp) {
          continue;
        }
        np = cp.nextTouched(v);
        if (pp === np) {
          v.setRelative(cp, cp, v.distance(pp, pp, false, true), v, true);
        }
        v.interpolate(cp, pp, np, v);
      }
    }
    function SHP(a, state) {
      var stack = state.stack;
      var rpi = a ? state.rp1 : state.rp2;
      var rp = (a ? state.z0 : state.z1)[rpi];
      var fv = state.fv;
      var pv = state.pv;
      var loop = state.loop;
      var z2 = state.z2;
      while (loop--) {
        var pi = stack.pop();
        var p = z2[pi];
        var d = pv.distance(rp, rp, false, true);
        fv.setRelative(p, p, d, pv);
        fv.touch(p);
        if (exports2.DEBUG) {
          console.log(state.step, (state.loop > 1 ? "loop " + (state.loop - loop) + ": " : "") + "SHP[" + (a ? "rp1" : "rp2") + "]", pi);
        }
      }
      state.loop = 1;
    }
    function SHC(a, state) {
      var stack = state.stack;
      var rpi = a ? state.rp1 : state.rp2;
      var rp = (a ? state.z0 : state.z1)[rpi];
      var fv = state.fv;
      var pv = state.pv;
      var ci = stack.pop();
      var sp = state.z2[state.contours[ci]];
      var p = sp;
      if (exports2.DEBUG) {
        console.log(state.step, "SHC[" + a + "]", ci);
      }
      var d = pv.distance(rp, rp, false, true);
      do {
        if (p !== rp) {
          fv.setRelative(p, p, d, pv);
        }
        p = p.nextPointOnContour;
      } while (p !== sp);
    }
    function SHZ(a, state) {
      var stack = state.stack;
      var rpi = a ? state.rp1 : state.rp2;
      var rp = (a ? state.z0 : state.z1)[rpi];
      var fv = state.fv;
      var pv = state.pv;
      var e = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SHZ[" + a + "]", e);
      }
      var z;
      switch (e) {
        case 0:
          z = state.tZone;
          break;
        case 1:
          z = state.gZone;
          break;
        default:
          throw new Error("Invalid zone");
      }
      var p;
      var d = pv.distance(rp, rp, false, true);
      var pLen = z.length - 2;
      for (var i = 0;i < pLen; i++) {
        p = z[i];
        fv.setRelative(p, p, d, pv);
      }
    }
    function SHPIX(state) {
      var stack = state.stack;
      var loop = state.loop;
      var fv = state.fv;
      var d = stack.pop() / 64;
      var z2 = state.z2;
      while (loop--) {
        var pi = stack.pop();
        var p = z2[pi];
        if (exports2.DEBUG) {
          console.log(state.step, (state.loop > 1 ? "loop " + (state.loop - loop) + ": " : "") + "SHPIX[]", pi, d);
        }
        fv.setRelative(p, p, d);
        fv.touch(p);
      }
      state.loop = 1;
    }
    function IP(state) {
      var stack = state.stack;
      var rp1i = state.rp1;
      var rp2i = state.rp2;
      var loop = state.loop;
      var rp1 = state.z0[rp1i];
      var rp2 = state.z1[rp2i];
      var fv = state.fv;
      var pv = state.dpv;
      var z2 = state.z2;
      while (loop--) {
        var pi = stack.pop();
        var p = z2[pi];
        if (exports2.DEBUG) {
          console.log(state.step, (state.loop > 1 ? "loop " + (state.loop - loop) + ": " : "") + "IP[]", pi, rp1i, "<->", rp2i);
        }
        fv.interpolate(p, rp1, rp2, pv);
        fv.touch(p);
      }
      state.loop = 1;
    }
    function MSIRP(a, state) {
      var stack = state.stack;
      var d = stack.pop() / 64;
      var pi = stack.pop();
      var p = state.z1[pi];
      var rp0 = state.z0[state.rp0];
      var fv = state.fv;
      var pv = state.pv;
      fv.setRelative(p, rp0, d, pv);
      fv.touch(p);
      if (exports2.DEBUG) {
        console.log(state.step, "MSIRP[" + a + "]", d, pi);
      }
      state.rp1 = state.rp0;
      state.rp2 = pi;
      if (a) {
        state.rp0 = pi;
      }
    }
    function ALIGNRP(state) {
      var stack = state.stack;
      var rp0i = state.rp0;
      var rp0 = state.z0[rp0i];
      var loop = state.loop;
      var fv = state.fv;
      var pv = state.pv;
      var z1 = state.z1;
      while (loop--) {
        var pi = stack.pop();
        var p = z1[pi];
        if (exports2.DEBUG) {
          console.log(state.step, (state.loop > 1 ? "loop " + (state.loop - loop) + ": " : "") + "ALIGNRP[]", pi);
        }
        fv.setRelative(p, rp0, 0, pv);
        fv.touch(p);
      }
      state.loop = 1;
    }
    function RTDG(state) {
      if (exports2.DEBUG) {
        console.log(state.step, "RTDG[]");
      }
      state.round = roundToDoubleGrid;
    }
    function MIAP(round, state) {
      var stack = state.stack;
      var n = stack.pop();
      var pi = stack.pop();
      var p = state.z0[pi];
      var fv = state.fv;
      var pv = state.pv;
      var cv = state.cvt[n];
      if (exports2.DEBUG) {
        console.log(state.step, "MIAP[" + round + "]", n, "(", cv, ")", pi);
      }
      var d = pv.distance(p, HPZero);
      if (round) {
        if (Math.abs(d - cv) < state.cvCutIn) {
          d = cv;
        }
        d = state.round(d);
      }
      fv.setRelative(p, HPZero, d, pv);
      if (state.zp0 === 0) {
        p.xo = p.x;
        p.yo = p.y;
      }
      fv.touch(p);
      state.rp0 = state.rp1 = pi;
    }
    function NPUSHB(state) {
      var prog = state.prog;
      var ip = state.ip;
      var stack = state.stack;
      var n = prog[++ip];
      if (exports2.DEBUG) {
        console.log(state.step, "NPUSHB[]", n);
      }
      for (var i = 0;i < n; i++) {
        stack.push(prog[++ip]);
      }
      state.ip = ip;
    }
    function NPUSHW(state) {
      var ip = state.ip;
      var prog = state.prog;
      var stack = state.stack;
      var n = prog[++ip];
      if (exports2.DEBUG) {
        console.log(state.step, "NPUSHW[]", n);
      }
      for (var i = 0;i < n; i++) {
        var w = prog[++ip] << 8 | prog[++ip];
        if (w & 32768) {
          w = -((w ^ 65535) + 1);
        }
        stack.push(w);
      }
      state.ip = ip;
    }
    function WS(state) {
      var stack = state.stack;
      var store = state.store;
      if (!store) {
        store = state.store = [];
      }
      var v = stack.pop();
      var l = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "WS", v, l);
      }
      store[l] = v;
    }
    function RS(state) {
      var stack = state.stack;
      var store = state.store;
      var l = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "RS", l);
      }
      var v = store && store[l] || 0;
      stack.push(v);
    }
    function WCVTP(state) {
      var stack = state.stack;
      var v = stack.pop();
      var l = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "WCVTP", v, l);
      }
      state.cvt[l] = v / 64;
    }
    function RCVT(state) {
      var stack = state.stack;
      var cvte = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "RCVT", cvte);
      }
      stack.push(state.cvt[cvte] * 64);
    }
    function GC(a, state) {
      var stack = state.stack;
      var pi = stack.pop();
      var p = state.z2[pi];
      if (exports2.DEBUG) {
        console.log(state.step, "GC[" + a + "]", pi);
      }
      stack.push(state.dpv.distance(p, HPZero, a, false) * 64);
    }
    function MD(a, state) {
      var stack = state.stack;
      var pi2 = stack.pop();
      var pi1 = stack.pop();
      var p2 = state.z1[pi2];
      var p1 = state.z0[pi1];
      var d = state.dpv.distance(p1, p2, a, a);
      if (exports2.DEBUG) {
        console.log(state.step, "MD[" + a + "]", pi2, pi1, "->", d);
      }
      state.stack.push(Math.round(d * 64));
    }
    function MPPEM(state) {
      if (exports2.DEBUG) {
        console.log(state.step, "MPPEM[]");
      }
      state.stack.push(state.ppem);
    }
    function FLIPON(state) {
      if (exports2.DEBUG) {
        console.log(state.step, "FLIPON[]");
      }
      state.autoFlip = true;
    }
    function LT(state) {
      var stack = state.stack;
      var e2 = stack.pop();
      var e1 = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "LT[]", e2, e1);
      }
      stack.push(e1 < e2 ? 1 : 0);
    }
    function LTEQ(state) {
      var stack = state.stack;
      var e2 = stack.pop();
      var e1 = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "LTEQ[]", e2, e1);
      }
      stack.push(e1 <= e2 ? 1 : 0);
    }
    function GT(state) {
      var stack = state.stack;
      var e2 = stack.pop();
      var e1 = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "GT[]", e2, e1);
      }
      stack.push(e1 > e2 ? 1 : 0);
    }
    function GTEQ(state) {
      var stack = state.stack;
      var e2 = stack.pop();
      var e1 = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "GTEQ[]", e2, e1);
      }
      stack.push(e1 >= e2 ? 1 : 0);
    }
    function EQ(state) {
      var stack = state.stack;
      var e2 = stack.pop();
      var e1 = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "EQ[]", e2, e1);
      }
      stack.push(e2 === e1 ? 1 : 0);
    }
    function NEQ(state) {
      var stack = state.stack;
      var e2 = stack.pop();
      var e1 = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "NEQ[]", e2, e1);
      }
      stack.push(e2 !== e1 ? 1 : 0);
    }
    function ODD(state) {
      var stack = state.stack;
      var n = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "ODD[]", n);
      }
      stack.push(Math.trunc(n) % 2 ? 1 : 0);
    }
    function EVEN(state) {
      var stack = state.stack;
      var n = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "EVEN[]", n);
      }
      stack.push(Math.trunc(n) % 2 ? 0 : 1);
    }
    function IF(state) {
      var test = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "IF[]", test);
      }
      if (!test) {
        skip(state, true);
        if (exports2.DEBUG) {
          console.log(state.step, "EIF[]");
        }
      }
    }
    function EIF(state) {
      if (exports2.DEBUG) {
        console.log(state.step, "EIF[]");
      }
    }
    function AND(state) {
      var stack = state.stack;
      var e2 = stack.pop();
      var e1 = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "AND[]", e2, e1);
      }
      stack.push(e2 && e1 ? 1 : 0);
    }
    function OR(state) {
      var stack = state.stack;
      var e2 = stack.pop();
      var e1 = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "OR[]", e2, e1);
      }
      stack.push(e2 || e1 ? 1 : 0);
    }
    function NOT(state) {
      var stack = state.stack;
      var e = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "NOT[]", e);
      }
      stack.push(e ? 0 : 1);
    }
    function DELTAP123(b, state) {
      var stack = state.stack;
      var n = stack.pop();
      var fv = state.fv;
      var pv = state.pv;
      var ppem = state.ppem;
      var base = state.deltaBase + (b - 1) * 16;
      var ds = state.deltaShift;
      var z0 = state.z0;
      if (exports2.DEBUG) {
        console.log(state.step, "DELTAP[" + b + "]", n, stack);
      }
      for (var i = 0;i < n; i++) {
        var pi = stack.pop();
        var arg = stack.pop();
        var appem = base + ((arg & 240) >> 4);
        if (appem !== ppem) {
          continue;
        }
        var mag = (arg & 15) - 8;
        if (mag >= 0) {
          mag++;
        }
        if (exports2.DEBUG) {
          console.log(state.step, "DELTAPFIX", pi, "by", mag * ds);
        }
        var p = z0[pi];
        fv.setRelative(p, p, mag * ds, pv);
      }
    }
    function SDB(state) {
      var stack = state.stack;
      var n = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SDB[]", n);
      }
      state.deltaBase = n;
    }
    function SDS(state) {
      var stack = state.stack;
      var n = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SDS[]", n);
      }
      state.deltaShift = Math.pow(0.5, n);
    }
    function ADD(state) {
      var stack = state.stack;
      var n2 = stack.pop();
      var n1 = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "ADD[]", n2, n1);
      }
      stack.push(n1 + n2);
    }
    function SUB(state) {
      var stack = state.stack;
      var n2 = stack.pop();
      var n1 = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SUB[]", n2, n1);
      }
      stack.push(n1 - n2);
    }
    function DIV(state) {
      var stack = state.stack;
      var n2 = stack.pop();
      var n1 = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "DIV[]", n2, n1);
      }
      stack.push(n1 * 64 / n2);
    }
    function MUL(state) {
      var stack = state.stack;
      var n2 = stack.pop();
      var n1 = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "MUL[]", n2, n1);
      }
      stack.push(n1 * n2 / 64);
    }
    function ABS(state) {
      var stack = state.stack;
      var n = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "ABS[]", n);
      }
      stack.push(Math.abs(n));
    }
    function NEG(state) {
      var stack = state.stack;
      var n = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "NEG[]", n);
      }
      stack.push(-n);
    }
    function FLOOR(state) {
      var stack = state.stack;
      var n = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "FLOOR[]", n);
      }
      stack.push(Math.floor(n / 64) * 64);
    }
    function CEILING(state) {
      var stack = state.stack;
      var n = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "CEILING[]", n);
      }
      stack.push(Math.ceil(n / 64) * 64);
    }
    function ROUND(dt, state) {
      var stack = state.stack;
      var n = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "ROUND[]");
      }
      stack.push(state.round(n / 64) * 64);
    }
    function WCVTF(state) {
      var stack = state.stack;
      var v = stack.pop();
      var l = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "WCVTF[]", v, l);
      }
      state.cvt[l] = v * state.ppem / state.font.unitsPerEm;
    }
    function DELTAC123(b, state) {
      var stack = state.stack;
      var n = stack.pop();
      var ppem = state.ppem;
      var base = state.deltaBase + (b - 1) * 16;
      var ds = state.deltaShift;
      if (exports2.DEBUG) {
        console.log(state.step, "DELTAC[" + b + "]", n, stack);
      }
      for (var i = 0;i < n; i++) {
        var c = stack.pop();
        var arg = stack.pop();
        var appem = base + ((arg & 240) >> 4);
        if (appem !== ppem) {
          continue;
        }
        var mag = (arg & 15) - 8;
        if (mag >= 0) {
          mag++;
        }
        var delta = mag * ds;
        if (exports2.DEBUG) {
          console.log(state.step, "DELTACFIX", c, "by", delta);
        }
        state.cvt[c] += delta;
      }
    }
    function SROUND(state) {
      var n = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SROUND[]", n);
      }
      state.round = roundSuper;
      var period;
      switch (n & 192) {
        case 0:
          period = 0.5;
          break;
        case 64:
          period = 1;
          break;
        case 128:
          period = 2;
          break;
        default:
          throw new Error("invalid SROUND value");
      }
      state.srPeriod = period;
      switch (n & 48) {
        case 0:
          state.srPhase = 0;
          break;
        case 16:
          state.srPhase = 0.25 * period;
          break;
        case 32:
          state.srPhase = 0.5 * period;
          break;
        case 48:
          state.srPhase = 0.75 * period;
          break;
        default:
          throw new Error("invalid SROUND value");
      }
      n &= 15;
      if (n === 0) {
        state.srThreshold = 0;
      } else {
        state.srThreshold = (n / 8 - 0.5) * period;
      }
    }
    function S45ROUND(state) {
      var n = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "S45ROUND[]", n);
      }
      state.round = roundSuper;
      var period;
      switch (n & 192) {
        case 0:
          period = Math.sqrt(2) / 2;
          break;
        case 64:
          period = Math.sqrt(2);
          break;
        case 128:
          period = 2 * Math.sqrt(2);
          break;
        default:
          throw new Error("invalid S45ROUND value");
      }
      state.srPeriod = period;
      switch (n & 48) {
        case 0:
          state.srPhase = 0;
          break;
        case 16:
          state.srPhase = 0.25 * period;
          break;
        case 32:
          state.srPhase = 0.5 * period;
          break;
        case 48:
          state.srPhase = 0.75 * period;
          break;
        default:
          throw new Error("invalid S45ROUND value");
      }
      n &= 15;
      if (n === 0) {
        state.srThreshold = 0;
      } else {
        state.srThreshold = (n / 8 - 0.5) * period;
      }
    }
    function ROFF(state) {
      if (exports2.DEBUG) {
        console.log(state.step, "ROFF[]");
      }
      state.round = roundOff;
    }
    function RUTG(state) {
      if (exports2.DEBUG) {
        console.log(state.step, "RUTG[]");
      }
      state.round = roundUpToGrid;
    }
    function RDTG(state) {
      if (exports2.DEBUG) {
        console.log(state.step, "RDTG[]");
      }
      state.round = roundDownToGrid;
    }
    function SCANCTRL(state) {
      var n = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SCANCTRL[]", n);
      }
    }
    function SDPVTL(a, state) {
      var stack = state.stack;
      var p2i = stack.pop();
      var p1i = stack.pop();
      var p2 = state.z2[p2i];
      var p1 = state.z1[p1i];
      if (exports2.DEBUG) {
        console.log(state.step, "SDPVTL[" + a + "]", p2i, p1i);
      }
      var dx;
      var dy;
      if (!a) {
        dx = p1.x - p2.x;
        dy = p1.y - p2.y;
      } else {
        dx = p2.y - p1.y;
        dy = p1.x - p2.x;
      }
      state.dpv = getUnitVector(dx, dy);
    }
    function GETINFO(state) {
      var stack = state.stack;
      var sel = stack.pop();
      var r = 0;
      if (exports2.DEBUG) {
        console.log(state.step, "GETINFO[]", sel);
      }
      if (sel & 1) {
        r = 35;
      }
      if (sel & 32) {
        r |= 4096;
      }
      stack.push(r);
    }
    function ROLL(state) {
      var stack = state.stack;
      var a = stack.pop();
      var b = stack.pop();
      var c = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "ROLL[]");
      }
      stack.push(b);
      stack.push(a);
      stack.push(c);
    }
    function MAX(state) {
      var stack = state.stack;
      var e2 = stack.pop();
      var e1 = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "MAX[]", e2, e1);
      }
      stack.push(Math.max(e1, e2));
    }
    function MIN(state) {
      var stack = state.stack;
      var e2 = stack.pop();
      var e1 = stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "MIN[]", e2, e1);
      }
      stack.push(Math.min(e1, e2));
    }
    function SCANTYPE(state) {
      var n = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "SCANTYPE[]", n);
      }
    }
    function INSTCTRL(state) {
      var s = state.stack.pop();
      var v = state.stack.pop();
      if (exports2.DEBUG) {
        console.log(state.step, "INSTCTRL[]", s, v);
      }
      switch (s) {
        case 1:
          state.inhibitGridFit = !!v;
          return;
        case 2:
          state.ignoreCvt = !!v;
          return;
        default:
          throw new Error("invalid INSTCTRL[] selector");
      }
    }
    function PUSHB(n, state) {
      var stack = state.stack;
      var prog = state.prog;
      var ip = state.ip;
      if (exports2.DEBUG) {
        console.log(state.step, "PUSHB[" + n + "]");
      }
      for (var i = 0;i < n; i++) {
        stack.push(prog[++ip]);
      }
      state.ip = ip;
    }
    function PUSHW(n, state) {
      var ip = state.ip;
      var prog = state.prog;
      var stack = state.stack;
      if (exports2.DEBUG) {
        console.log(state.ip, "PUSHW[" + n + "]");
      }
      for (var i = 0;i < n; i++) {
        var w = prog[++ip] << 8 | prog[++ip];
        if (w & 32768) {
          w = -((w ^ 65535) + 1);
        }
        stack.push(w);
      }
      state.ip = ip;
    }
    function MDRP_MIRP(indirect, setRp0, keepD, ro, dt, state) {
      var stack = state.stack;
      var cvte = indirect && stack.pop();
      var pi = stack.pop();
      var rp0i = state.rp0;
      var rp = state.z0[rp0i];
      var p = state.z1[pi];
      var md = state.minDis;
      var fv = state.fv;
      var pv = state.dpv;
      var od;
      var d;
      var sign;
      var cv;
      d = od = pv.distance(p, rp, true, true);
      sign = d >= 0 ? 1 : -1;
      d = Math.abs(d);
      if (indirect) {
        cv = state.cvt[cvte];
        if (ro && Math.abs(d - cv) < state.cvCutIn) {
          d = cv;
        }
      }
      if (keepD && d < md) {
        d = md;
      }
      if (ro) {
        d = state.round(d);
      }
      fv.setRelative(p, rp, sign * d, pv);
      fv.touch(p);
      if (exports2.DEBUG) {
        console.log(state.step, (indirect ? "MIRP[" : "MDRP[") + (setRp0 ? "M" : "m") + (keepD ? ">" : "_") + (ro ? "R" : "_") + (dt === 0 ? "Gr" : dt === 1 ? "Bl" : dt === 2 ? "Wh" : "") + "]", indirect ? cvte + "(" + state.cvt[cvte] + "," + cv + ")" : "", pi, "(d =", od, "->", sign * d, ")");
      }
      state.rp1 = state.rp0;
      state.rp2 = pi;
      if (setRp0) {
        state.rp0 = pi;
      }
    }
    instructionTable = [
      SVTCA.bind(undefined, yUnitVector),
      SVTCA.bind(undefined, xUnitVector),
      SPVTCA.bind(undefined, yUnitVector),
      SPVTCA.bind(undefined, xUnitVector),
      SFVTCA.bind(undefined, yUnitVector),
      SFVTCA.bind(undefined, xUnitVector),
      SPVTL.bind(undefined, 0),
      SPVTL.bind(undefined, 1),
      SFVTL.bind(undefined, 0),
      SFVTL.bind(undefined, 1),
      SPVFS,
      SFVFS,
      GPV,
      GFV,
      SFVTPV,
      ISECT,
      SRP0,
      SRP1,
      SRP2,
      SZP0,
      SZP1,
      SZP2,
      SZPS,
      SLOOP,
      RTG,
      RTHG,
      SMD,
      ELSE,
      JMPR,
      SCVTCI,
      undefined,
      undefined,
      DUP,
      POP,
      CLEAR,
      SWAP,
      DEPTH,
      CINDEX,
      MINDEX,
      undefined,
      undefined,
      undefined,
      LOOPCALL,
      CALL,
      FDEF,
      undefined,
      MDAP.bind(undefined, 0),
      MDAP.bind(undefined, 1),
      IUP.bind(undefined, yUnitVector),
      IUP.bind(undefined, xUnitVector),
      SHP.bind(undefined, 0),
      SHP.bind(undefined, 1),
      SHC.bind(undefined, 0),
      SHC.bind(undefined, 1),
      SHZ.bind(undefined, 0),
      SHZ.bind(undefined, 1),
      SHPIX,
      IP,
      MSIRP.bind(undefined, 0),
      MSIRP.bind(undefined, 1),
      ALIGNRP,
      RTDG,
      MIAP.bind(undefined, 0),
      MIAP.bind(undefined, 1),
      NPUSHB,
      NPUSHW,
      WS,
      RS,
      WCVTP,
      RCVT,
      GC.bind(undefined, 0),
      GC.bind(undefined, 1),
      undefined,
      MD.bind(undefined, 0),
      MD.bind(undefined, 1),
      MPPEM,
      undefined,
      FLIPON,
      undefined,
      undefined,
      LT,
      LTEQ,
      GT,
      GTEQ,
      EQ,
      NEQ,
      ODD,
      EVEN,
      IF,
      EIF,
      AND,
      OR,
      NOT,
      DELTAP123.bind(undefined, 1),
      SDB,
      SDS,
      ADD,
      SUB,
      DIV,
      MUL,
      ABS,
      NEG,
      FLOOR,
      CEILING,
      ROUND.bind(undefined, 0),
      ROUND.bind(undefined, 1),
      ROUND.bind(undefined, 2),
      ROUND.bind(undefined, 3),
      undefined,
      undefined,
      undefined,
      undefined,
      WCVTF,
      DELTAP123.bind(undefined, 2),
      DELTAP123.bind(undefined, 3),
      DELTAC123.bind(undefined, 1),
      DELTAC123.bind(undefined, 2),
      DELTAC123.bind(undefined, 3),
      SROUND,
      S45ROUND,
      undefined,
      undefined,
      ROFF,
      undefined,
      RUTG,
      RDTG,
      POP,
      POP,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      SCANCTRL,
      SDPVTL.bind(undefined, 0),
      SDPVTL.bind(undefined, 1),
      GETINFO,
      undefined,
      ROLL,
      MAX,
      MIN,
      SCANTYPE,
      INSTCTRL,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      PUSHB.bind(undefined, 1),
      PUSHB.bind(undefined, 2),
      PUSHB.bind(undefined, 3),
      PUSHB.bind(undefined, 4),
      PUSHB.bind(undefined, 5),
      PUSHB.bind(undefined, 6),
      PUSHB.bind(undefined, 7),
      PUSHB.bind(undefined, 8),
      PUSHW.bind(undefined, 1),
      PUSHW.bind(undefined, 2),
      PUSHW.bind(undefined, 3),
      PUSHW.bind(undefined, 4),
      PUSHW.bind(undefined, 5),
      PUSHW.bind(undefined, 6),
      PUSHW.bind(undefined, 7),
      PUSHW.bind(undefined, 8),
      MDRP_MIRP.bind(undefined, 0, 0, 0, 0, 0),
      MDRP_MIRP.bind(undefined, 0, 0, 0, 0, 1),
      MDRP_MIRP.bind(undefined, 0, 0, 0, 0, 2),
      MDRP_MIRP.bind(undefined, 0, 0, 0, 0, 3),
      MDRP_MIRP.bind(undefined, 0, 0, 0, 1, 0),
      MDRP_MIRP.bind(undefined, 0, 0, 0, 1, 1),
      MDRP_MIRP.bind(undefined, 0, 0, 0, 1, 2),
      MDRP_MIRP.bind(undefined, 0, 0, 0, 1, 3),
      MDRP_MIRP.bind(undefined, 0, 0, 1, 0, 0),
      MDRP_MIRP.bind(undefined, 0, 0, 1, 0, 1),
      MDRP_MIRP.bind(undefined, 0, 0, 1, 0, 2),
      MDRP_MIRP.bind(undefined, 0, 0, 1, 0, 3),
      MDRP_MIRP.bind(undefined, 0, 0, 1, 1, 0),
      MDRP_MIRP.bind(undefined, 0, 0, 1, 1, 1),
      MDRP_MIRP.bind(undefined, 0, 0, 1, 1, 2),
      MDRP_MIRP.bind(undefined, 0, 0, 1, 1, 3),
      MDRP_MIRP.bind(undefined, 0, 1, 0, 0, 0),
      MDRP_MIRP.bind(undefined, 0, 1, 0, 0, 1),
      MDRP_MIRP.bind(undefined, 0, 1, 0, 0, 2),
      MDRP_MIRP.bind(undefined, 0, 1, 0, 0, 3),
      MDRP_MIRP.bind(undefined, 0, 1, 0, 1, 0),
      MDRP_MIRP.bind(undefined, 0, 1, 0, 1, 1),
      MDRP_MIRP.bind(undefined, 0, 1, 0, 1, 2),
      MDRP_MIRP.bind(undefined, 0, 1, 0, 1, 3),
      MDRP_MIRP.bind(undefined, 0, 1, 1, 0, 0),
      MDRP_MIRP.bind(undefined, 0, 1, 1, 0, 1),
      MDRP_MIRP.bind(undefined, 0, 1, 1, 0, 2),
      MDRP_MIRP.bind(undefined, 0, 1, 1, 0, 3),
      MDRP_MIRP.bind(undefined, 0, 1, 1, 1, 0),
      MDRP_MIRP.bind(undefined, 0, 1, 1, 1, 1),
      MDRP_MIRP.bind(undefined, 0, 1, 1, 1, 2),
      MDRP_MIRP.bind(undefined, 0, 1, 1, 1, 3),
      MDRP_MIRP.bind(undefined, 1, 0, 0, 0, 0),
      MDRP_MIRP.bind(undefined, 1, 0, 0, 0, 1),
      MDRP_MIRP.bind(undefined, 1, 0, 0, 0, 2),
      MDRP_MIRP.bind(undefined, 1, 0, 0, 0, 3),
      MDRP_MIRP.bind(undefined, 1, 0, 0, 1, 0),
      MDRP_MIRP.bind(undefined, 1, 0, 0, 1, 1),
      MDRP_MIRP.bind(undefined, 1, 0, 0, 1, 2),
      MDRP_MIRP.bind(undefined, 1, 0, 0, 1, 3),
      MDRP_MIRP.bind(undefined, 1, 0, 1, 0, 0),
      MDRP_MIRP.bind(undefined, 1, 0, 1, 0, 1),
      MDRP_MIRP.bind(undefined, 1, 0, 1, 0, 2),
      MDRP_MIRP.bind(undefined, 1, 0, 1, 0, 3),
      MDRP_MIRP.bind(undefined, 1, 0, 1, 1, 0),
      MDRP_MIRP.bind(undefined, 1, 0, 1, 1, 1),
      MDRP_MIRP.bind(undefined, 1, 0, 1, 1, 2),
      MDRP_MIRP.bind(undefined, 1, 0, 1, 1, 3),
      MDRP_MIRP.bind(undefined, 1, 1, 0, 0, 0),
      MDRP_MIRP.bind(undefined, 1, 1, 0, 0, 1),
      MDRP_MIRP.bind(undefined, 1, 1, 0, 0, 2),
      MDRP_MIRP.bind(undefined, 1, 1, 0, 0, 3),
      MDRP_MIRP.bind(undefined, 1, 1, 0, 1, 0),
      MDRP_MIRP.bind(undefined, 1, 1, 0, 1, 1),
      MDRP_MIRP.bind(undefined, 1, 1, 0, 1, 2),
      MDRP_MIRP.bind(undefined, 1, 1, 0, 1, 3),
      MDRP_MIRP.bind(undefined, 1, 1, 1, 0, 0),
      MDRP_MIRP.bind(undefined, 1, 1, 1, 0, 1),
      MDRP_MIRP.bind(undefined, 1, 1, 1, 0, 2),
      MDRP_MIRP.bind(undefined, 1, 1, 1, 0, 3),
      MDRP_MIRP.bind(undefined, 1, 1, 1, 1, 0),
      MDRP_MIRP.bind(undefined, 1, 1, 1, 1, 1),
      MDRP_MIRP.bind(undefined, 1, 1, 1, 1, 2),
      MDRP_MIRP.bind(undefined, 1, 1, 1, 1, 3)
    ];
    function Token(char) {
      this.char = char;
      this.state = {};
      this.activeState = null;
    }
    function ContextRange(startIndex, endOffset, contextName) {
      this.contextName = contextName;
      this.startIndex = startIndex;
      this.endOffset = endOffset;
    }
    function ContextChecker(contextName, checkStart, checkEnd) {
      this.contextName = contextName;
      this.openRange = null;
      this.ranges = [];
      this.checkStart = checkStart;
      this.checkEnd = checkEnd;
    }
    function ContextParams(context, currentIndex) {
      this.context = context;
      this.index = currentIndex;
      this.length = context.length;
      this.current = context[currentIndex];
      this.backtrack = context.slice(0, currentIndex);
      this.lookahead = context.slice(currentIndex + 1);
    }
    function Event(eventId) {
      this.eventId = eventId;
      this.subscribers = [];
    }
    function initializeCoreEvents(events) {
      var this$1 = this;
      var coreEvents = [
        "start",
        "end",
        "next",
        "newToken",
        "contextStart",
        "contextEnd",
        "insertToken",
        "removeToken",
        "removeRange",
        "replaceToken",
        "replaceRange",
        "composeRUD",
        "updateContextsRanges"
      ];
      coreEvents.forEach(function(eventId) {
        Object.defineProperty(this$1.events, eventId, {
          value: new Event(eventId)
        });
      });
      if (!!events) {
        coreEvents.forEach(function(eventId) {
          var event = events[eventId];
          if (typeof event === "function") {
            this$1.events[eventId].subscribe(event);
          }
        });
      }
      var requiresContextUpdate = [
        "insertToken",
        "removeToken",
        "removeRange",
        "replaceToken",
        "replaceRange",
        "composeRUD"
      ];
      requiresContextUpdate.forEach(function(eventId) {
        this$1.events[eventId].subscribe(this$1.updateContextsRanges);
      });
    }
    function Tokenizer(events) {
      this.tokens = [];
      this.registeredContexts = {};
      this.contextCheckers = [];
      this.events = {};
      this.registeredModifiers = [];
      initializeCoreEvents.call(this, events);
    }
    Token.prototype.setState = function(key, value) {
      this.state[key] = value;
      this.activeState = { key, value: this.state[key] };
      return this.activeState;
    };
    Token.prototype.getState = function(stateId) {
      return this.state[stateId] || null;
    };
    Tokenizer.prototype.inboundIndex = function(index) {
      return index >= 0 && index < this.tokens.length;
    };
    Tokenizer.prototype.composeRUD = function(RUDs) {
      var this$1 = this;
      var silent = true;
      var state = RUDs.map(function(RUD) {
        return this$1[RUD[0]].apply(this$1, RUD.slice(1).concat(silent));
      });
      var hasFAILObject = function(obj) {
        return typeof obj === "object" && obj.hasOwnProperty("FAIL");
      };
      if (state.every(hasFAILObject)) {
        return {
          FAIL: "composeRUD: one or more operations hasn't completed successfully",
          report: state.filter(hasFAILObject)
        };
      }
      this.dispatch("composeRUD", [state.filter(function(op) {
        return !hasFAILObject(op);
      })]);
    };
    Tokenizer.prototype.replaceRange = function(startIndex, offset, tokens, silent) {
      offset = offset !== null ? offset : this.tokens.length;
      var isTokenType = tokens.every(function(token) {
        return token instanceof Token;
      });
      if (!isNaN(startIndex) && this.inboundIndex(startIndex) && isTokenType) {
        var replaced = this.tokens.splice.apply(this.tokens, [startIndex, offset].concat(tokens));
        if (!silent) {
          this.dispatch("replaceToken", [startIndex, offset, tokens]);
        }
        return [replaced, tokens];
      } else {
        return { FAIL: "replaceRange: invalid tokens or startIndex." };
      }
    };
    Tokenizer.prototype.replaceToken = function(index, token, silent) {
      if (!isNaN(index) && this.inboundIndex(index) && token instanceof Token) {
        var replaced = this.tokens.splice(index, 1, token);
        if (!silent) {
          this.dispatch("replaceToken", [index, token]);
        }
        return [replaced[0], token];
      } else {
        return { FAIL: "replaceToken: invalid token or index." };
      }
    };
    Tokenizer.prototype.removeRange = function(startIndex, offset, silent) {
      offset = !isNaN(offset) ? offset : this.tokens.length;
      var tokens = this.tokens.splice(startIndex, offset);
      if (!silent) {
        this.dispatch("removeRange", [tokens, startIndex, offset]);
      }
      return tokens;
    };
    Tokenizer.prototype.removeToken = function(index, silent) {
      if (!isNaN(index) && this.inboundIndex(index)) {
        var token = this.tokens.splice(index, 1);
        if (!silent) {
          this.dispatch("removeToken", [token, index]);
        }
        return token;
      } else {
        return { FAIL: "removeToken: invalid token index." };
      }
    };
    Tokenizer.prototype.insertToken = function(tokens, index, silent) {
      var tokenType = tokens.every(function(token) {
        return token instanceof Token;
      });
      if (tokenType) {
        this.tokens.splice.apply(this.tokens, [index, 0].concat(tokens));
        if (!silent) {
          this.dispatch("insertToken", [tokens, index]);
        }
        return tokens;
      } else {
        return { FAIL: "insertToken: invalid token(s)." };
      }
    };
    Tokenizer.prototype.registerModifier = function(modifierId, condition, modifier) {
      this.events.newToken.subscribe(function(token, contextParams) {
        var conditionParams = [token, contextParams];
        var canApplyModifier = condition === null || condition.apply(this, conditionParams) === true;
        var modifierParams = [token, contextParams];
        if (canApplyModifier) {
          var newStateValue = modifier.apply(this, modifierParams);
          token.setState(modifierId, newStateValue);
        }
      });
      this.registeredModifiers.push(modifierId);
    };
    Event.prototype.subscribe = function(eventHandler) {
      if (typeof eventHandler === "function") {
        return this.subscribers.push(eventHandler) - 1;
      } else {
        return { FAIL: "invalid '" + this.eventId + "' event handler" };
      }
    };
    Event.prototype.unsubscribe = function(subsId) {
      this.subscribers.splice(subsId, 1);
    };
    ContextParams.prototype.setCurrentIndex = function(index) {
      this.index = index;
      this.current = this.context[index];
      this.backtrack = this.context.slice(0, index);
      this.lookahead = this.context.slice(index + 1);
    };
    ContextParams.prototype.get = function(offset) {
      switch (true) {
        case offset === 0:
          return this.current;
        case (offset < 0 && Math.abs(offset) <= this.backtrack.length):
          return this.backtrack.slice(offset)[0];
        case (offset > 0 && offset <= this.lookahead.length):
          return this.lookahead[offset - 1];
        default:
          return null;
      }
    };
    Tokenizer.prototype.rangeToText = function(range) {
      if (range instanceof ContextRange) {
        return this.getRangeTokens(range).map(function(token) {
          return token.char;
        }).join("");
      }
    };
    Tokenizer.prototype.getText = function() {
      return this.tokens.map(function(token) {
        return token.char;
      }).join("");
    };
    Tokenizer.prototype.getContext = function(contextName) {
      var context = this.registeredContexts[contextName];
      return context ? context : null;
    };
    Tokenizer.prototype.on = function(eventName, eventHandler) {
      var event = this.events[eventName];
      if (!!event) {
        return event.subscribe(eventHandler);
      } else {
        return null;
      }
    };
    Tokenizer.prototype.dispatch = function(eventName, args) {
      var this$1 = this;
      var event = this.events[eventName];
      if (event instanceof Event) {
        event.subscribers.forEach(function(subscriber) {
          subscriber.apply(this$1, args || []);
        });
      }
    };
    Tokenizer.prototype.registerContextChecker = function(contextName, contextStartCheck, contextEndCheck) {
      if (!!this.getContext(contextName)) {
        return {
          FAIL: "context name '" + contextName + "' is already registered."
        };
      }
      if (typeof contextStartCheck !== "function") {
        return {
          FAIL: "missing context start check."
        };
      }
      if (typeof contextEndCheck !== "function") {
        return {
          FAIL: "missing context end check."
        };
      }
      var contextCheckers = new ContextChecker(contextName, contextStartCheck, contextEndCheck);
      this.registeredContexts[contextName] = contextCheckers;
      this.contextCheckers.push(contextCheckers);
      return contextCheckers;
    };
    Tokenizer.prototype.getRangeTokens = function(range) {
      var endIndex = range.startIndex + range.endOffset;
      return [].concat(this.tokens.slice(range.startIndex, endIndex));
    };
    Tokenizer.prototype.getContextRanges = function(contextName) {
      var context = this.getContext(contextName);
      if (!!context) {
        return context.ranges;
      } else {
        return { FAIL: "context checker '" + contextName + "' is not registered." };
      }
    };
    Tokenizer.prototype.resetContextsRanges = function() {
      var registeredContexts = this.registeredContexts;
      for (var contextName in registeredContexts) {
        if (registeredContexts.hasOwnProperty(contextName)) {
          var context = registeredContexts[contextName];
          context.ranges = [];
        }
      }
    };
    Tokenizer.prototype.updateContextsRanges = function() {
      this.resetContextsRanges();
      var chars = this.tokens.map(function(token) {
        return token.char;
      });
      for (var i = 0;i < chars.length; i++) {
        var contextParams = new ContextParams(chars, i);
        this.runContextCheck(contextParams);
      }
      this.dispatch("updateContextsRanges", [this.registeredContexts]);
    };
    Tokenizer.prototype.setEndOffset = function(offset, contextName) {
      var startIndex = this.getContext(contextName).openRange.startIndex;
      var range = new ContextRange(startIndex, offset, contextName);
      var ranges = this.getContext(contextName).ranges;
      range.rangeId = contextName + "." + ranges.length;
      ranges.push(range);
      this.getContext(contextName).openRange = null;
      return range;
    };
    Tokenizer.prototype.runContextCheck = function(contextParams) {
      var this$1 = this;
      var index = contextParams.index;
      this.contextCheckers.forEach(function(contextChecker) {
        var contextName = contextChecker.contextName;
        var openRange = this$1.getContext(contextName).openRange;
        if (!openRange && contextChecker.checkStart(contextParams)) {
          openRange = new ContextRange(index, null, contextName);
          this$1.getContext(contextName).openRange = openRange;
          this$1.dispatch("contextStart", [contextName, index]);
        }
        if (!!openRange && contextChecker.checkEnd(contextParams)) {
          var offset = index - openRange.startIndex + 1;
          var range = this$1.setEndOffset(offset, contextName);
          this$1.dispatch("contextEnd", [contextName, range]);
        }
      });
    };
    Tokenizer.prototype.tokenize = function(text) {
      this.tokens = [];
      this.resetContextsRanges();
      var chars = Array.from(text);
      this.dispatch("start");
      for (var i = 0;i < chars.length; i++) {
        var char = chars[i];
        var contextParams = new ContextParams(chars, i);
        this.dispatch("next", [contextParams]);
        this.runContextCheck(contextParams);
        var token = new Token(char);
        this.tokens.push(token);
        this.dispatch("newToken", [token, contextParams]);
      }
      this.dispatch("end", [this.tokens]);
      return this.tokens;
    };
    function isArabicChar(c) {
      return /[\u0600-\u065F\u066A-\u06D2\u06FA-\u06FF]/.test(c);
    }
    function isIsolatedArabicChar(char) {
      return /[\u0630\u0690\u0621\u0631\u0661\u0671\u0622\u0632\u0672\u0692\u06C2\u0623\u0673\u0693\u06C3\u0624\u0694\u06C4\u0625\u0675\u0695\u06C5\u06E5\u0676\u0696\u06C6\u0627\u0677\u0697\u06C7\u0648\u0688\u0698\u06C8\u0689\u0699\u06C9\u068A\u06CA\u066B\u068B\u06CB\u068C\u068D\u06CD\u06FD\u068E\u06EE\u06FE\u062F\u068F\u06CF\u06EF]/.test(char);
    }
    function isTashkeelArabicChar(char) {
      return /[\u0600-\u0605\u060C-\u060E\u0610-\u061B\u061E\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/.test(char);
    }
    function isLatinChar(c) {
      return /[A-z]/.test(c);
    }
    function isWhiteSpace(c) {
      return /\s/.test(c);
    }
    function FeatureQuery(font) {
      this.font = font;
      this.features = {};
    }
    function SubstitutionAction(action) {
      this.id = action.id;
      this.tag = action.tag;
      this.substitution = action.substitution;
    }
    function lookupCoverage(glyphIndex, coverage) {
      if (!glyphIndex) {
        return -1;
      }
      switch (coverage.format) {
        case 1:
          return coverage.glyphs.indexOf(glyphIndex);
        case 2:
          var ranges = coverage.ranges;
          for (var i = 0;i < ranges.length; i++) {
            var range = ranges[i];
            if (glyphIndex >= range.start && glyphIndex <= range.end) {
              var offset = glyphIndex - range.start;
              return range.index + offset;
            }
          }
          break;
        default:
          return -1;
      }
      return -1;
    }
    function singleSubstitutionFormat1(glyphIndex, subtable) {
      var substituteIndex = lookupCoverage(glyphIndex, subtable.coverage);
      if (substituteIndex === -1) {
        return null;
      }
      return glyphIndex + subtable.deltaGlyphId;
    }
    function singleSubstitutionFormat2(glyphIndex, subtable) {
      var substituteIndex = lookupCoverage(glyphIndex, subtable.coverage);
      if (substituteIndex === -1) {
        return null;
      }
      return subtable.substitute[substituteIndex];
    }
    function lookupCoverageList(coverageList, contextParams) {
      var lookupList = [];
      for (var i = 0;i < coverageList.length; i++) {
        var coverage = coverageList[i];
        var glyphIndex = contextParams.current;
        glyphIndex = Array.isArray(glyphIndex) ? glyphIndex[0] : glyphIndex;
        var lookupIndex = lookupCoverage(glyphIndex, coverage);
        if (lookupIndex !== -1) {
          lookupList.push(lookupIndex);
        }
      }
      if (lookupList.length !== coverageList.length) {
        return -1;
      }
      return lookupList;
    }
    function chainingSubstitutionFormat3(contextParams, subtable) {
      var lookupsCount = subtable.inputCoverage.length + subtable.lookaheadCoverage.length + subtable.backtrackCoverage.length;
      if (contextParams.context.length < lookupsCount) {
        return [];
      }
      var inputLookups = lookupCoverageList(subtable.inputCoverage, contextParams);
      if (inputLookups === -1) {
        return [];
      }
      var lookaheadOffset = subtable.inputCoverage.length - 1;
      if (contextParams.lookahead.length < subtable.lookaheadCoverage.length) {
        return [];
      }
      var lookaheadContext = contextParams.lookahead.slice(lookaheadOffset);
      while (lookaheadContext.length && isTashkeelArabicChar(lookaheadContext[0].char)) {
        lookaheadContext.shift();
      }
      var lookaheadParams = new ContextParams(lookaheadContext, 0);
      var lookaheadLookups = lookupCoverageList(subtable.lookaheadCoverage, lookaheadParams);
      var backtrackContext = [].concat(contextParams.backtrack);
      backtrackContext.reverse();
      while (backtrackContext.length && isTashkeelArabicChar(backtrackContext[0].char)) {
        backtrackContext.shift();
      }
      if (backtrackContext.length < subtable.backtrackCoverage.length) {
        return [];
      }
      var backtrackParams = new ContextParams(backtrackContext, 0);
      var backtrackLookups = lookupCoverageList(subtable.backtrackCoverage, backtrackParams);
      var contextRulesMatch = inputLookups.length === subtable.inputCoverage.length && lookaheadLookups.length === subtable.lookaheadCoverage.length && backtrackLookups.length === subtable.backtrackCoverage.length;
      var substitutions = [];
      if (contextRulesMatch) {
        for (var i = 0;i < subtable.lookupRecords.length; i++) {
          var lookupRecord = subtable.lookupRecords[i];
          var lookupListIndex = lookupRecord.lookupListIndex;
          var lookupTable = this.getLookupByIndex(lookupListIndex);
          for (var s = 0;s < lookupTable.subtables.length; s++) {
            var subtable$1 = lookupTable.subtables[s];
            var lookup = this.getLookupMethod(lookupTable, subtable$1);
            var substitutionType = this.getSubstitutionType(lookupTable, subtable$1);
            if (substitutionType === "12") {
              for (var n = 0;n < inputLookups.length; n++) {
                var glyphIndex = contextParams.get(n);
                var substitution = lookup(glyphIndex);
                if (substitution) {
                  substitutions.push(substitution);
                }
              }
            }
          }
        }
      }
      return substitutions;
    }
    function ligatureSubstitutionFormat1(contextParams, subtable) {
      var glyphIndex = contextParams.current;
      var ligSetIndex = lookupCoverage(glyphIndex, subtable.coverage);
      if (ligSetIndex === -1) {
        return null;
      }
      var ligature;
      var ligatureSet = subtable.ligatureSets[ligSetIndex];
      for (var s = 0;s < ligatureSet.length; s++) {
        ligature = ligatureSet[s];
        for (var l = 0;l < ligature.components.length; l++) {
          var lookaheadItem = contextParams.lookahead[l];
          var component = ligature.components[l];
          if (lookaheadItem !== component) {
            break;
          }
          if (l === ligature.components.length - 1) {
            return ligature;
          }
        }
      }
      return null;
    }
    function decompositionSubstitutionFormat1(glyphIndex, subtable) {
      var substituteIndex = lookupCoverage(glyphIndex, subtable.coverage);
      if (substituteIndex === -1) {
        return null;
      }
      return subtable.sequences[substituteIndex];
    }
    FeatureQuery.prototype.getDefaultScriptFeaturesIndexes = function() {
      var scripts = this.font.tables.gsub.scripts;
      for (var s = 0;s < scripts.length; s++) {
        var script = scripts[s];
        if (script.tag === "DFLT") {
          return script.script.defaultLangSys.featureIndexes;
        }
      }
      return [];
    };
    FeatureQuery.prototype.getScriptFeaturesIndexes = function(scriptTag) {
      var tables = this.font.tables;
      if (!tables.gsub) {
        return [];
      }
      if (!scriptTag) {
        return this.getDefaultScriptFeaturesIndexes();
      }
      var scripts = this.font.tables.gsub.scripts;
      for (var i = 0;i < scripts.length; i++) {
        var script = scripts[i];
        if (script.tag === scriptTag && script.script.defaultLangSys) {
          return script.script.defaultLangSys.featureIndexes;
        } else {
          var langSysRecords = script.langSysRecords;
          if (!!langSysRecords) {
            for (var j = 0;j < langSysRecords.length; j++) {
              var langSysRecord = langSysRecords[j];
              if (langSysRecord.tag === scriptTag) {
                var langSys = langSysRecord.langSys;
                return langSys.featureIndexes;
              }
            }
          }
        }
      }
      return this.getDefaultScriptFeaturesIndexes();
    };
    FeatureQuery.prototype.mapTagsToFeatures = function(features, scriptTag) {
      var tags = {};
      for (var i = 0;i < features.length; i++) {
        var tag = features[i].tag;
        var feature = features[i].feature;
        tags[tag] = feature;
      }
      this.features[scriptTag].tags = tags;
    };
    FeatureQuery.prototype.getScriptFeatures = function(scriptTag) {
      var features = this.features[scriptTag];
      if (this.features.hasOwnProperty(scriptTag)) {
        return features;
      }
      var featuresIndexes = this.getScriptFeaturesIndexes(scriptTag);
      if (!featuresIndexes) {
        return null;
      }
      var gsub = this.font.tables.gsub;
      features = featuresIndexes.map(function(index) {
        return gsub.features[index];
      });
      this.features[scriptTag] = features;
      this.mapTagsToFeatures(features, scriptTag);
      return features;
    };
    FeatureQuery.prototype.getSubstitutionType = function(lookupTable, subtable) {
      var lookupType = lookupTable.lookupType.toString();
      var substFormat = subtable.substFormat.toString();
      return lookupType + substFormat;
    };
    FeatureQuery.prototype.getLookupMethod = function(lookupTable, subtable) {
      var this$1 = this;
      var substitutionType = this.getSubstitutionType(lookupTable, subtable);
      switch (substitutionType) {
        case "11":
          return function(glyphIndex) {
            return singleSubstitutionFormat1.apply(this$1, [glyphIndex, subtable]);
          };
        case "12":
          return function(glyphIndex) {
            return singleSubstitutionFormat2.apply(this$1, [glyphIndex, subtable]);
          };
        case "63":
          return function(contextParams) {
            return chainingSubstitutionFormat3.apply(this$1, [contextParams, subtable]);
          };
        case "41":
          return function(contextParams) {
            return ligatureSubstitutionFormat1.apply(this$1, [contextParams, subtable]);
          };
        case "21":
          return function(glyphIndex) {
            return decompositionSubstitutionFormat1.apply(this$1, [glyphIndex, subtable]);
          };
        default:
          throw new Error("lookupType: " + lookupTable.lookupType + " - " + "substFormat: " + subtable.substFormat + " " + "is not yet supported");
      }
    };
    FeatureQuery.prototype.lookupFeature = function(query) {
      var contextParams = query.contextParams;
      var currentIndex = contextParams.index;
      var feature = this.getFeature({
        tag: query.tag,
        script: query.script
      });
      if (!feature) {
        return new Error("font '" + this.font.names.fullName.en + "' " + "doesn't support feature '" + query.tag + "' " + "for script '" + query.script + "'.");
      }
      var lookups = this.getFeatureLookups(feature);
      var substitutions = [].concat(contextParams.context);
      for (var l = 0;l < lookups.length; l++) {
        var lookupTable = lookups[l];
        var subtables = this.getLookupSubtables(lookupTable);
        for (var s = 0;s < subtables.length; s++) {
          var subtable = subtables[s];
          var substType = this.getSubstitutionType(lookupTable, subtable);
          var lookup = this.getLookupMethod(lookupTable, subtable);
          var substitution = undefined;
          switch (substType) {
            case "11":
              substitution = lookup(contextParams.current);
              if (substitution) {
                substitutions.splice(currentIndex, 1, new SubstitutionAction({
                  id: 11,
                  tag: query.tag,
                  substitution
                }));
              }
              break;
            case "12":
              substitution = lookup(contextParams.current);
              if (substitution) {
                substitutions.splice(currentIndex, 1, new SubstitutionAction({
                  id: 12,
                  tag: query.tag,
                  substitution
                }));
              }
              break;
            case "63":
              substitution = lookup(contextParams);
              if (Array.isArray(substitution) && substitution.length) {
                substitutions.splice(currentIndex, 1, new SubstitutionAction({
                  id: 63,
                  tag: query.tag,
                  substitution
                }));
              }
              break;
            case "41":
              substitution = lookup(contextParams);
              if (substitution) {
                substitutions.splice(currentIndex, 1, new SubstitutionAction({
                  id: 41,
                  tag: query.tag,
                  substitution
                }));
              }
              break;
            case "21":
              substitution = lookup(contextParams.current);
              if (substitution) {
                substitutions.splice(currentIndex, 1, new SubstitutionAction({
                  id: 21,
                  tag: query.tag,
                  substitution
                }));
              }
              break;
          }
          contextParams = new ContextParams(substitutions, currentIndex);
          if (Array.isArray(substitution) && !substitution.length) {
            continue;
          }
          substitution = null;
        }
      }
      return substitutions.length ? substitutions : null;
    };
    FeatureQuery.prototype.supports = function(query) {
      if (!query.script) {
        return false;
      }
      this.getScriptFeatures(query.script);
      var supportedScript = this.features.hasOwnProperty(query.script);
      if (!query.tag) {
        return supportedScript;
      }
      var supportedFeature = this.features[query.script].some(function(feature) {
        return feature.tag === query.tag;
      });
      return supportedScript && supportedFeature;
    };
    FeatureQuery.prototype.getLookupSubtables = function(lookupTable) {
      return lookupTable.subtables || null;
    };
    FeatureQuery.prototype.getLookupByIndex = function(index) {
      var lookups = this.font.tables.gsub.lookups;
      return lookups[index] || null;
    };
    FeatureQuery.prototype.getFeatureLookups = function(feature) {
      return feature.lookupListIndexes.map(this.getLookupByIndex.bind(this));
    };
    FeatureQuery.prototype.getFeature = function getFeature(query) {
      if (!this.font) {
        return { FAIL: "No font was found" };
      }
      if (!this.features.hasOwnProperty(query.script)) {
        this.getScriptFeatures(query.script);
      }
      var scriptFeatures = this.features[query.script];
      if (!scriptFeatures) {
        return { FAIL: "No feature for script " + query.script };
      }
      if (!scriptFeatures.tags[query.tag]) {
        return null;
      }
      return this.features[query.script].tags[query.tag];
    };
    function arabicWordStartCheck(contextParams) {
      var char = contextParams.current;
      var prevChar = contextParams.get(-1);
      return prevChar === null && isArabicChar(char) || !isArabicChar(prevChar) && isArabicChar(char);
    }
    function arabicWordEndCheck(contextParams) {
      var nextChar = contextParams.get(1);
      return nextChar === null || !isArabicChar(nextChar);
    }
    var arabicWordCheck = {
      startCheck: arabicWordStartCheck,
      endCheck: arabicWordEndCheck
    };
    function arabicSentenceStartCheck(contextParams) {
      var char = contextParams.current;
      var prevChar = contextParams.get(-1);
      return (isArabicChar(char) || isTashkeelArabicChar(char)) && !isArabicChar(prevChar);
    }
    function arabicSentenceEndCheck(contextParams) {
      var nextChar = contextParams.get(1);
      switch (true) {
        case nextChar === null:
          return true;
        case (!isArabicChar(nextChar) && !isTashkeelArabicChar(nextChar)):
          var nextIsWhitespace = isWhiteSpace(nextChar);
          if (!nextIsWhitespace) {
            return true;
          }
          if (nextIsWhitespace) {
            var arabicCharAhead = false;
            arabicCharAhead = contextParams.lookahead.some(function(c) {
              return isArabicChar(c) || isTashkeelArabicChar(c);
            });
            if (!arabicCharAhead) {
              return true;
            }
          }
          break;
        default:
          return false;
      }
    }
    var arabicSentenceCheck = {
      startCheck: arabicSentenceStartCheck,
      endCheck: arabicSentenceEndCheck
    };
    function singleSubstitutionFormat1$1(action, tokens, index) {
      tokens[index].setState(action.tag, action.substitution);
    }
    function singleSubstitutionFormat2$1(action, tokens, index) {
      tokens[index].setState(action.tag, action.substitution);
    }
    function chainingSubstitutionFormat3$1(action, tokens, index) {
      action.substitution.forEach(function(subst, offset) {
        var token = tokens[index + offset];
        token.setState(action.tag, subst);
      });
    }
    function ligatureSubstitutionFormat1$1(action, tokens, index) {
      var token = tokens[index];
      token.setState(action.tag, action.substitution.ligGlyph);
      var compsCount = action.substitution.components.length;
      for (var i = 0;i < compsCount; i++) {
        token = tokens[index + i + 1];
        token.setState("deleted", true);
      }
    }
    var SUBSTITUTIONS = {
      11: singleSubstitutionFormat1$1,
      12: singleSubstitutionFormat2$1,
      63: chainingSubstitutionFormat3$1,
      41: ligatureSubstitutionFormat1$1
    };
    function applySubstitution(action, tokens, index) {
      if (action instanceof SubstitutionAction && SUBSTITUTIONS[action.id]) {
        SUBSTITUTIONS[action.id](action, tokens, index);
      }
    }
    function willConnectPrev(charContextParams) {
      var backtrack = [].concat(charContextParams.backtrack);
      for (var i = backtrack.length - 1;i >= 0; i--) {
        var prevChar = backtrack[i];
        var isolated = isIsolatedArabicChar(prevChar);
        var tashkeel = isTashkeelArabicChar(prevChar);
        if (!isolated && !tashkeel) {
          return true;
        }
        if (isolated) {
          return false;
        }
      }
      return false;
    }
    function willConnectNext(charContextParams) {
      if (isIsolatedArabicChar(charContextParams.current)) {
        return false;
      }
      for (var i = 0;i < charContextParams.lookahead.length; i++) {
        var nextChar = charContextParams.lookahead[i];
        var tashkeel = isTashkeelArabicChar(nextChar);
        if (!tashkeel) {
          return true;
        }
      }
      return false;
    }
    function arabicPresentationForms(range) {
      var this$1 = this;
      var script = "arab";
      var tags = this.featuresTags[script];
      var tokens = this.tokenizer.getRangeTokens(range);
      if (tokens.length === 1) {
        return;
      }
      var contextParams = new ContextParams(tokens.map(function(token) {
        return token.getState("glyphIndex");
      }), 0);
      var charContextParams = new ContextParams(tokens.map(function(token) {
        return token.char;
      }), 0);
      tokens.forEach(function(token, index) {
        if (isTashkeelArabicChar(token.char)) {
          return;
        }
        contextParams.setCurrentIndex(index);
        charContextParams.setCurrentIndex(index);
        var CONNECT = 0;
        if (willConnectPrev(charContextParams)) {
          CONNECT |= 1;
        }
        if (willConnectNext(charContextParams)) {
          CONNECT |= 2;
        }
        var tag;
        switch (CONNECT) {
          case 1:
            tag = "fina";
            break;
          case 2:
            tag = "init";
            break;
          case 3:
            tag = "medi";
            break;
        }
        if (tags.indexOf(tag) === -1) {
          return;
        }
        var substitutions = this$1.query.lookupFeature({
          tag,
          script,
          contextParams
        });
        if (substitutions instanceof Error) {
          return console.info(substitutions.message);
        }
        substitutions.forEach(function(action, index) {
          if (action instanceof SubstitutionAction) {
            applySubstitution(action, tokens, index);
            contextParams.context[index] = action.substitution;
          }
        });
      });
    }
    function getContextParams(tokens, index) {
      var context = tokens.map(function(token) {
        return token.activeState.value;
      });
      return new ContextParams(context, index || 0);
    }
    function arabicRequiredLigatures(range) {
      var this$1 = this;
      var script = "arab";
      var tokens = this.tokenizer.getRangeTokens(range);
      var contextParams = getContextParams(tokens);
      contextParams.context.forEach(function(glyphIndex, index) {
        contextParams.setCurrentIndex(index);
        var substitutions = this$1.query.lookupFeature({
          tag: "rlig",
          script,
          contextParams
        });
        if (substitutions.length) {
          substitutions.forEach(function(action) {
            return applySubstitution(action, tokens, index);
          });
          contextParams = getContextParams(tokens);
        }
      });
    }
    function latinWordStartCheck(contextParams) {
      var char = contextParams.current;
      var prevChar = contextParams.get(-1);
      return prevChar === null && isLatinChar(char) || !isLatinChar(prevChar) && isLatinChar(char);
    }
    function latinWordEndCheck(contextParams) {
      var nextChar = contextParams.get(1);
      return nextChar === null || !isLatinChar(nextChar);
    }
    var latinWordCheck = {
      startCheck: latinWordStartCheck,
      endCheck: latinWordEndCheck
    };
    function getContextParams$1(tokens, index) {
      var context = tokens.map(function(token) {
        return token.activeState.value;
      });
      return new ContextParams(context, index || 0);
    }
    function latinLigature(range) {
      var this$1 = this;
      var script = "latn";
      var tokens = this.tokenizer.getRangeTokens(range);
      var contextParams = getContextParams$1(tokens);
      contextParams.context.forEach(function(glyphIndex, index) {
        contextParams.setCurrentIndex(index);
        var substitutions = this$1.query.lookupFeature({
          tag: "liga",
          script,
          contextParams
        });
        if (substitutions.length) {
          substitutions.forEach(function(action) {
            return applySubstitution(action, tokens, index);
          });
          contextParams = getContextParams$1(tokens);
        }
      });
    }
    function Bidi(baseDir) {
      this.baseDir = baseDir || "ltr";
      this.tokenizer = new Tokenizer;
      this.featuresTags = {};
    }
    Bidi.prototype.setText = function(text) {
      this.text = text;
    };
    Bidi.prototype.contextChecks = {
      latinWordCheck,
      arabicWordCheck,
      arabicSentenceCheck
    };
    function registerContextChecker(checkId) {
      var check = this.contextChecks[checkId + "Check"];
      return this.tokenizer.registerContextChecker(checkId, check.startCheck, check.endCheck);
    }
    function tokenizeText() {
      registerContextChecker.call(this, "latinWord");
      registerContextChecker.call(this, "arabicWord");
      registerContextChecker.call(this, "arabicSentence");
      return this.tokenizer.tokenize(this.text);
    }
    function reverseArabicSentences() {
      var this$1 = this;
      var ranges = this.tokenizer.getContextRanges("arabicSentence");
      ranges.forEach(function(range) {
        var rangeTokens = this$1.tokenizer.getRangeTokens(range);
        this$1.tokenizer.replaceRange(range.startIndex, range.endOffset, rangeTokens.reverse());
      });
    }
    Bidi.prototype.registerFeatures = function(script, tags) {
      var this$1 = this;
      var supportedTags = tags.filter(function(tag) {
        return this$1.query.supports({ script, tag });
      });
      if (!this.featuresTags.hasOwnProperty(script)) {
        this.featuresTags[script] = supportedTags;
      } else {
        this.featuresTags[script] = this.featuresTags[script].concat(supportedTags);
      }
    };
    Bidi.prototype.applyFeatures = function(font, features) {
      if (!font) {
        throw new Error("No valid font was provided to apply features");
      }
      if (!this.query) {
        this.query = new FeatureQuery(font);
      }
      for (var f = 0;f < features.length; f++) {
        var feature = features[f];
        if (!this.query.supports({ script: feature.script })) {
          continue;
        }
        this.registerFeatures(feature.script, feature.tags);
      }
    };
    Bidi.prototype.registerModifier = function(modifierId, condition, modifier) {
      this.tokenizer.registerModifier(modifierId, condition, modifier);
    };
    function checkGlyphIndexStatus() {
      if (this.tokenizer.registeredModifiers.indexOf("glyphIndex") === -1) {
        throw new Error("glyphIndex modifier is required to apply " + "arabic presentation features.");
      }
    }
    function applyArabicPresentationForms() {
      var this$1 = this;
      var script = "arab";
      if (!this.featuresTags.hasOwnProperty(script)) {
        return;
      }
      checkGlyphIndexStatus.call(this);
      var ranges = this.tokenizer.getContextRanges("arabicWord");
      ranges.forEach(function(range) {
        arabicPresentationForms.call(this$1, range);
      });
    }
    function applyArabicRequireLigatures() {
      var this$1 = this;
      var script = "arab";
      if (!this.featuresTags.hasOwnProperty(script)) {
        return;
      }
      var tags = this.featuresTags[script];
      if (tags.indexOf("rlig") === -1) {
        return;
      }
      checkGlyphIndexStatus.call(this);
      var ranges = this.tokenizer.getContextRanges("arabicWord");
      ranges.forEach(function(range) {
        arabicRequiredLigatures.call(this$1, range);
      });
    }
    function applyLatinLigatures() {
      var this$1 = this;
      var script = "latn";
      if (!this.featuresTags.hasOwnProperty(script)) {
        return;
      }
      var tags = this.featuresTags[script];
      if (tags.indexOf("liga") === -1) {
        return;
      }
      checkGlyphIndexStatus.call(this);
      var ranges = this.tokenizer.getContextRanges("latinWord");
      ranges.forEach(function(range) {
        latinLigature.call(this$1, range);
      });
    }
    Bidi.prototype.checkContextReady = function(contextId) {
      return !!this.tokenizer.getContext(contextId);
    };
    Bidi.prototype.applyFeaturesToContexts = function() {
      if (this.checkContextReady("arabicWord")) {
        applyArabicPresentationForms.call(this);
        applyArabicRequireLigatures.call(this);
      }
      if (this.checkContextReady("latinWord")) {
        applyLatinLigatures.call(this);
      }
      if (this.checkContextReady("arabicSentence")) {
        reverseArabicSentences.call(this);
      }
    };
    Bidi.prototype.processText = function(text) {
      if (!this.text || this.text !== text) {
        this.setText(text);
        tokenizeText.call(this);
        this.applyFeaturesToContexts();
      }
    };
    Bidi.prototype.getBidiText = function(text) {
      this.processText(text);
      return this.tokenizer.getText();
    };
    Bidi.prototype.getTextGlyphs = function(text) {
      this.processText(text);
      var indexes = [];
      for (var i = 0;i < this.tokenizer.tokens.length; i++) {
        var token = this.tokenizer.tokens[i];
        if (token.state.deleted) {
          continue;
        }
        var index = token.activeState.value;
        indexes.push(Array.isArray(index) ? index[0] : index);
      }
      return indexes;
    };
    function Font(options) {
      options = options || {};
      options.tables = options.tables || {};
      if (!options.empty) {
        checkArgument(options.familyName, "When creating a new Font object, familyName is required.");
        checkArgument(options.styleName, "When creating a new Font object, styleName is required.");
        checkArgument(options.unitsPerEm, "When creating a new Font object, unitsPerEm is required.");
        checkArgument(options.ascender, "When creating a new Font object, ascender is required.");
        checkArgument(options.descender <= 0, "When creating a new Font object, negative descender value is required.");
        this.names = {
          fontFamily: { en: options.familyName || " " },
          fontSubfamily: { en: options.styleName || " " },
          fullName: { en: options.fullName || options.familyName + " " + options.styleName },
          postScriptName: { en: options.postScriptName || (options.familyName + options.styleName).replace(/\s/g, "") },
          designer: { en: options.designer || " " },
          designerURL: { en: options.designerURL || " " },
          manufacturer: { en: options.manufacturer || " " },
          manufacturerURL: { en: options.manufacturerURL || " " },
          license: { en: options.license || " " },
          licenseURL: { en: options.licenseURL || " " },
          version: { en: options.version || "Version 0.1" },
          description: { en: options.description || " " },
          copyright: { en: options.copyright || " " },
          trademark: { en: options.trademark || " " }
        };
        this.unitsPerEm = options.unitsPerEm || 1000;
        this.ascender = options.ascender;
        this.descender = options.descender;
        this.createdTimestamp = options.createdTimestamp;
        this.tables = Object.assign(options.tables, {
          os2: Object.assign({
            usWeightClass: options.weightClass || this.usWeightClasses.MEDIUM,
            usWidthClass: options.widthClass || this.usWidthClasses.MEDIUM,
            fsSelection: options.fsSelection || this.fsSelectionValues.REGULAR
          }, options.tables.os2)
        });
      }
      this.supported = true;
      this.glyphs = new glyphset.GlyphSet(this, options.glyphs || []);
      this.encoding = new DefaultEncoding(this);
      this.position = new Position(this);
      this.substitution = new Substitution(this);
      this.tables = this.tables || {};
      this._push = null;
      this._hmtxTableData = {};
      Object.defineProperty(this, "hinting", {
        get: function() {
          if (this._hinting) {
            return this._hinting;
          }
          if (this.outlinesFormat === "truetype") {
            return this._hinting = new Hinting(this);
          }
        }
      });
    }
    Font.prototype.hasChar = function(c) {
      return this.encoding.charToGlyphIndex(c) !== null;
    };
    Font.prototype.charToGlyphIndex = function(s) {
      return this.encoding.charToGlyphIndex(s);
    };
    Font.prototype.charToGlyph = function(c) {
      var glyphIndex = this.charToGlyphIndex(c);
      var glyph = this.glyphs.get(glyphIndex);
      if (!glyph) {
        glyph = this.glyphs.get(0);
      }
      return glyph;
    };
    Font.prototype.updateFeatures = function(options) {
      return this.defaultRenderOptions.features.map(function(feature) {
        if (feature.script === "latn") {
          return {
            script: "latn",
            tags: feature.tags.filter(function(tag) {
              return options[tag];
            })
          };
        } else {
          return feature;
        }
      });
    };
    Font.prototype.stringToGlyphs = function(s, options) {
      var this$1 = this;
      var bidi = new Bidi;
      var charToGlyphIndexMod = function(token) {
        return this$1.charToGlyphIndex(token.char);
      };
      bidi.registerModifier("glyphIndex", null, charToGlyphIndexMod);
      var features = options ? this.updateFeatures(options.features) : this.defaultRenderOptions.features;
      bidi.applyFeatures(this, features);
      var indexes = bidi.getTextGlyphs(s);
      var length = indexes.length;
      var glyphs = new Array(length);
      var notdef = this.glyphs.get(0);
      for (var i = 0;i < length; i += 1) {
        glyphs[i] = this.glyphs.get(indexes[i]) || notdef;
      }
      return glyphs;
    };
    Font.prototype.nameToGlyphIndex = function(name) {
      return this.glyphNames.nameToGlyphIndex(name);
    };
    Font.prototype.nameToGlyph = function(name) {
      var glyphIndex = this.nameToGlyphIndex(name);
      var glyph = this.glyphs.get(glyphIndex);
      if (!glyph) {
        glyph = this.glyphs.get(0);
      }
      return glyph;
    };
    Font.prototype.glyphIndexToName = function(gid) {
      if (!this.glyphNames.glyphIndexToName) {
        return "";
      }
      return this.glyphNames.glyphIndexToName(gid);
    };
    Font.prototype.getKerningValue = function(leftGlyph, rightGlyph) {
      leftGlyph = leftGlyph.index || leftGlyph;
      rightGlyph = rightGlyph.index || rightGlyph;
      var gposKerning = this.position.defaultKerningTables;
      if (gposKerning) {
        return this.position.getKerningValue(gposKerning, leftGlyph, rightGlyph);
      }
      return this.kerningPairs[leftGlyph + "," + rightGlyph] || 0;
    };
    Font.prototype.defaultRenderOptions = {
      kerning: true,
      features: [
        { script: "arab", tags: ["init", "medi", "fina", "rlig"] },
        { script: "latn", tags: ["liga", "rlig"] }
      ]
    };
    Font.prototype.forEachGlyph = function(text, x, y, fontSize, options, callback) {
      x = x !== undefined ? x : 0;
      y = y !== undefined ? y : 0;
      fontSize = fontSize !== undefined ? fontSize : 72;
      options = Object.assign({}, this.defaultRenderOptions, options);
      var fontScale = 1 / this.unitsPerEm * fontSize;
      var glyphs = this.stringToGlyphs(text, options);
      var kerningLookups;
      if (options.kerning) {
        var script = options.script || this.position.getDefaultScriptName();
        kerningLookups = this.position.getKerningTables(script, options.language);
      }
      for (var i = 0;i < glyphs.length; i += 1) {
        var glyph = glyphs[i];
        callback.call(this, glyph, x, y, fontSize, options);
        if (glyph.advanceWidth) {
          x += glyph.advanceWidth * fontScale;
        }
        if (options.kerning && i < glyphs.length - 1) {
          var kerningValue = kerningLookups ? this.position.getKerningValue(kerningLookups, glyph.index, glyphs[i + 1].index) : this.getKerningValue(glyph, glyphs[i + 1]);
          x += kerningValue * fontScale;
        }
        if (options.letterSpacing) {
          x += options.letterSpacing * fontSize;
        } else if (options.tracking) {
          x += options.tracking / 1000 * fontSize;
        }
      }
      return x;
    };
    Font.prototype.getPath = function(text, x, y, fontSize, options) {
      var fullPath = new Path;
      this.forEachGlyph(text, x, y, fontSize, options, function(glyph, gX, gY, gFontSize) {
        var glyphPath = glyph.getPath(gX, gY, gFontSize, options, this);
        fullPath.extend(glyphPath);
      });
      return fullPath;
    };
    Font.prototype.getPaths = function(text, x, y, fontSize, options) {
      var glyphPaths = [];
      this.forEachGlyph(text, x, y, fontSize, options, function(glyph, gX, gY, gFontSize) {
        var glyphPath = glyph.getPath(gX, gY, gFontSize, options, this);
        glyphPaths.push(glyphPath);
      });
      return glyphPaths;
    };
    Font.prototype.getAdvanceWidth = function(text, fontSize, options) {
      return this.forEachGlyph(text, 0, 0, fontSize, options, function() {});
    };
    Font.prototype.draw = function(ctx, text, x, y, fontSize, options) {
      this.getPath(text, x, y, fontSize, options).draw(ctx);
    };
    Font.prototype.drawPoints = function(ctx, text, x, y, fontSize, options) {
      this.forEachGlyph(text, x, y, fontSize, options, function(glyph, gX, gY, gFontSize) {
        glyph.drawPoints(ctx, gX, gY, gFontSize);
      });
    };
    Font.prototype.drawMetrics = function(ctx, text, x, y, fontSize, options) {
      this.forEachGlyph(text, x, y, fontSize, options, function(glyph, gX, gY, gFontSize) {
        glyph.drawMetrics(ctx, gX, gY, gFontSize);
      });
    };
    Font.prototype.getEnglishName = function(name) {
      var translations = this.names[name];
      if (translations) {
        return translations.en;
      }
    };
    Font.prototype.validate = function() {
      var _this = this;
      function assert(predicate, message) {}
      function assertNamePresent(name) {
        var englishName = _this.getEnglishName(name);
        assert(englishName && englishName.trim().length > 0);
      }
      assertNamePresent("fontFamily");
      assertNamePresent("weightName");
      assertNamePresent("manufacturer");
      assertNamePresent("copyright");
      assertNamePresent("version");
      assert(this.unitsPerEm > 0);
    };
    Font.prototype.toTables = function() {
      return sfnt.fontToTable(this);
    };
    Font.prototype.toBuffer = function() {
      console.warn("Font.toBuffer is deprecated. Use Font.toArrayBuffer instead.");
      return this.toArrayBuffer();
    };
    Font.prototype.toArrayBuffer = function() {
      var sfntTable = this.toTables();
      var bytes = sfntTable.encode();
      var buffer = new ArrayBuffer(bytes.length);
      var intArray = new Uint8Array(buffer);
      for (var i = 0;i < bytes.length; i++) {
        intArray[i] = bytes[i];
      }
      return buffer;
    };
    Font.prototype.download = function(fileName) {
      var familyName = this.getEnglishName("fontFamily");
      var styleName = this.getEnglishName("fontSubfamily");
      fileName = fileName || familyName.replace(/\s/g, "") + "-" + styleName + ".otf";
      var arrayBuffer = this.toArrayBuffer();
      if (isBrowser()) {
        window.URL = window.URL || window.webkitURL;
        if (window.URL) {
          var dataView = new DataView(arrayBuffer);
          var blob = new Blob([dataView], { type: "font/opentype" });
          var link = document.createElement("a");
          link.href = window.URL.createObjectURL(blob);
          link.download = fileName;
          var event = document.createEvent("MouseEvents");
          event.initEvent("click", true, false);
          link.dispatchEvent(event);
        } else {
          console.warn("Font file could not be downloaded. Try using a different browser.");
        }
      } else {
        var fs = __require("fs");
        var buffer = arrayBufferToNodeBuffer(arrayBuffer);
        fs.writeFileSync(fileName, buffer);
      }
    };
    Font.prototype.fsSelectionValues = {
      ITALIC: 1,
      UNDERSCORE: 2,
      NEGATIVE: 4,
      OUTLINED: 8,
      STRIKEOUT: 16,
      BOLD: 32,
      REGULAR: 64,
      USER_TYPO_METRICS: 128,
      WWS: 256,
      OBLIQUE: 512
    };
    Font.prototype.usWidthClasses = {
      ULTRA_CONDENSED: 1,
      EXTRA_CONDENSED: 2,
      CONDENSED: 3,
      SEMI_CONDENSED: 4,
      MEDIUM: 5,
      SEMI_EXPANDED: 6,
      EXPANDED: 7,
      EXTRA_EXPANDED: 8,
      ULTRA_EXPANDED: 9
    };
    Font.prototype.usWeightClasses = {
      THIN: 100,
      EXTRA_LIGHT: 200,
      LIGHT: 300,
      NORMAL: 400,
      MEDIUM: 500,
      SEMI_BOLD: 600,
      BOLD: 700,
      EXTRA_BOLD: 800,
      BLACK: 900
    };
    function addName(name, names) {
      var nameString = JSON.stringify(name);
      var nameID = 256;
      for (var nameKey in names) {
        var n = parseInt(nameKey);
        if (!n || n < 256) {
          continue;
        }
        if (JSON.stringify(names[nameKey]) === nameString) {
          return n;
        }
        if (nameID <= n) {
          nameID = n + 1;
        }
      }
      names[nameID] = name;
      return nameID;
    }
    function makeFvarAxis(n, axis, names) {
      var nameID = addName(axis.name, names);
      return [
        { name: "tag_" + n, type: "TAG", value: axis.tag },
        { name: "minValue_" + n, type: "FIXED", value: axis.minValue << 16 },
        { name: "defaultValue_" + n, type: "FIXED", value: axis.defaultValue << 16 },
        { name: "maxValue_" + n, type: "FIXED", value: axis.maxValue << 16 },
        { name: "flags_" + n, type: "USHORT", value: 0 },
        { name: "nameID_" + n, type: "USHORT", value: nameID }
      ];
    }
    function parseFvarAxis(data, start, names) {
      var axis = {};
      var p = new parse.Parser(data, start);
      axis.tag = p.parseTag();
      axis.minValue = p.parseFixed();
      axis.defaultValue = p.parseFixed();
      axis.maxValue = p.parseFixed();
      p.skip("uShort", 1);
      axis.name = names[p.parseUShort()] || {};
      return axis;
    }
    function makeFvarInstance(n, inst, axes, names) {
      var nameID = addName(inst.name, names);
      var fields = [
        { name: "nameID_" + n, type: "USHORT", value: nameID },
        { name: "flags_" + n, type: "USHORT", value: 0 }
      ];
      for (var i = 0;i < axes.length; ++i) {
        var axisTag = axes[i].tag;
        fields.push({
          name: "axis_" + n + " " + axisTag,
          type: "FIXED",
          value: inst.coordinates[axisTag] << 16
        });
      }
      return fields;
    }
    function parseFvarInstance(data, start, axes, names) {
      var inst = {};
      var p = new parse.Parser(data, start);
      inst.name = names[p.parseUShort()] || {};
      p.skip("uShort", 1);
      inst.coordinates = {};
      for (var i = 0;i < axes.length; ++i) {
        inst.coordinates[axes[i].tag] = p.parseFixed();
      }
      return inst;
    }
    function makeFvarTable(fvar, names) {
      var result = new table.Table("fvar", [
        { name: "version", type: "ULONG", value: 65536 },
        { name: "offsetToData", type: "USHORT", value: 0 },
        { name: "countSizePairs", type: "USHORT", value: 2 },
        { name: "axisCount", type: "USHORT", value: fvar.axes.length },
        { name: "axisSize", type: "USHORT", value: 20 },
        { name: "instanceCount", type: "USHORT", value: fvar.instances.length },
        { name: "instanceSize", type: "USHORT", value: 4 + fvar.axes.length * 4 }
      ]);
      result.offsetToData = result.sizeOf();
      for (var i = 0;i < fvar.axes.length; i++) {
        result.fields = result.fields.concat(makeFvarAxis(i, fvar.axes[i], names));
      }
      for (var j = 0;j < fvar.instances.length; j++) {
        result.fields = result.fields.concat(makeFvarInstance(j, fvar.instances[j], fvar.axes, names));
      }
      return result;
    }
    function parseFvarTable(data, start, names) {
      var p = new parse.Parser(data, start);
      var tableVersion = p.parseULong();
      check.argument(tableVersion === 65536, "Unsupported fvar table version.");
      var offsetToData = p.parseOffset16();
      p.skip("uShort", 1);
      var axisCount = p.parseUShort();
      var axisSize = p.parseUShort();
      var instanceCount = p.parseUShort();
      var instanceSize = p.parseUShort();
      var axes = [];
      for (var i = 0;i < axisCount; i++) {
        axes.push(parseFvarAxis(data, start + offsetToData + i * axisSize, names));
      }
      var instances = [];
      var instanceStart = start + offsetToData + axisCount * axisSize;
      for (var j = 0;j < instanceCount; j++) {
        instances.push(parseFvarInstance(data, instanceStart + j * instanceSize, axes, names));
      }
      return { axes, instances };
    }
    var fvar = { make: makeFvarTable, parse: parseFvarTable };
    var attachList = function() {
      return {
        coverage: this.parsePointer(Parser.coverage),
        attachPoints: this.parseList(Parser.pointer(Parser.uShortList))
      };
    };
    var caretValue = function() {
      var format = this.parseUShort();
      check.argument(format === 1 || format === 2 || format === 3, "Unsupported CaretValue table version.");
      if (format === 1) {
        return { coordinate: this.parseShort() };
      } else if (format === 2) {
        return { pointindex: this.parseShort() };
      } else if (format === 3) {
        return { coordinate: this.parseShort() };
      }
    };
    var ligGlyph = function() {
      return this.parseList(Parser.pointer(caretValue));
    };
    var ligCaretList = function() {
      return {
        coverage: this.parsePointer(Parser.coverage),
        ligGlyphs: this.parseList(Parser.pointer(ligGlyph))
      };
    };
    var markGlyphSets = function() {
      this.parseUShort();
      return this.parseList(Parser.pointer(Parser.coverage));
    };
    function parseGDEFTable(data, start) {
      start = start || 0;
      var p = new Parser(data, start);
      var tableVersion = p.parseVersion(1);
      check.argument(tableVersion === 1 || tableVersion === 1.2 || tableVersion === 1.3, "Unsupported GDEF table version.");
      var gdef = {
        version: tableVersion,
        classDef: p.parsePointer(Parser.classDef),
        attachList: p.parsePointer(attachList),
        ligCaretList: p.parsePointer(ligCaretList),
        markAttachClassDef: p.parsePointer(Parser.classDef)
      };
      if (tableVersion >= 1.2) {
        gdef.markGlyphSets = p.parsePointer(markGlyphSets);
      }
      return gdef;
    }
    var gdef = { parse: parseGDEFTable };
    var subtableParsers$1 = new Array(10);
    subtableParsers$1[1] = function parseLookup1() {
      var start = this.offset + this.relativeOffset;
      var posformat = this.parseUShort();
      if (posformat === 1) {
        return {
          posFormat: 1,
          coverage: this.parsePointer(Parser.coverage),
          value: this.parseValueRecord()
        };
      } else if (posformat === 2) {
        return {
          posFormat: 2,
          coverage: this.parsePointer(Parser.coverage),
          values: this.parseValueRecordList()
        };
      }
      check.assert(false, "0x" + start.toString(16) + ": GPOS lookup type 1 format must be 1 or 2.");
    };
    subtableParsers$1[2] = function parseLookup2() {
      var start = this.offset + this.relativeOffset;
      var posFormat = this.parseUShort();
      check.assert(posFormat === 1 || posFormat === 2, "0x" + start.toString(16) + ": GPOS lookup type 2 format must be 1 or 2.");
      var coverage = this.parsePointer(Parser.coverage);
      var valueFormat1 = this.parseUShort();
      var valueFormat2 = this.parseUShort();
      if (posFormat === 1) {
        return {
          posFormat,
          coverage,
          valueFormat1,
          valueFormat2,
          pairSets: this.parseList(Parser.pointer(Parser.list(function() {
            return {
              secondGlyph: this.parseUShort(),
              value1: this.parseValueRecord(valueFormat1),
              value2: this.parseValueRecord(valueFormat2)
            };
          })))
        };
      } else if (posFormat === 2) {
        var classDef1 = this.parsePointer(Parser.classDef);
        var classDef2 = this.parsePointer(Parser.classDef);
        var class1Count = this.parseUShort();
        var class2Count = this.parseUShort();
        return {
          posFormat,
          coverage,
          valueFormat1,
          valueFormat2,
          classDef1,
          classDef2,
          class1Count,
          class2Count,
          classRecords: this.parseList(class1Count, Parser.list(class2Count, function() {
            return {
              value1: this.parseValueRecord(valueFormat1),
              value2: this.parseValueRecord(valueFormat2)
            };
          }))
        };
      }
    };
    subtableParsers$1[3] = function parseLookup3() {
      return { error: "GPOS Lookup 3 not supported" };
    };
    subtableParsers$1[4] = function parseLookup4() {
      return { error: "GPOS Lookup 4 not supported" };
    };
    subtableParsers$1[5] = function parseLookup5() {
      return { error: "GPOS Lookup 5 not supported" };
    };
    subtableParsers$1[6] = function parseLookup6() {
      return { error: "GPOS Lookup 6 not supported" };
    };
    subtableParsers$1[7] = function parseLookup7() {
      return { error: "GPOS Lookup 7 not supported" };
    };
    subtableParsers$1[8] = function parseLookup8() {
      return { error: "GPOS Lookup 8 not supported" };
    };
    subtableParsers$1[9] = function parseLookup9() {
      return { error: "GPOS Lookup 9 not supported" };
    };
    function parseGposTable(data, start) {
      start = start || 0;
      var p = new Parser(data, start);
      var tableVersion = p.parseVersion(1);
      check.argument(tableVersion === 1 || tableVersion === 1.1, "Unsupported GPOS table version " + tableVersion);
      if (tableVersion === 1) {
        return {
          version: tableVersion,
          scripts: p.parseScriptList(),
          features: p.parseFeatureList(),
          lookups: p.parseLookupList(subtableParsers$1)
        };
      } else {
        return {
          version: tableVersion,
          scripts: p.parseScriptList(),
          features: p.parseFeatureList(),
          lookups: p.parseLookupList(subtableParsers$1),
          variations: p.parseFeatureVariationsList()
        };
      }
    }
    var subtableMakers$1 = new Array(10);
    function makeGposTable(gpos) {
      return new table.Table("GPOS", [
        { name: "version", type: "ULONG", value: 65536 },
        { name: "scripts", type: "TABLE", value: new table.ScriptList(gpos.scripts) },
        { name: "features", type: "TABLE", value: new table.FeatureList(gpos.features) },
        { name: "lookups", type: "TABLE", value: new table.LookupList(gpos.lookups, subtableMakers$1) }
      ]);
    }
    var gpos = { parse: parseGposTable, make: makeGposTable };
    function parseWindowsKernTable(p) {
      var pairs = {};
      p.skip("uShort");
      var subtableVersion = p.parseUShort();
      check.argument(subtableVersion === 0, "Unsupported kern sub-table version.");
      p.skip("uShort", 2);
      var nPairs = p.parseUShort();
      p.skip("uShort", 3);
      for (var i = 0;i < nPairs; i += 1) {
        var leftIndex = p.parseUShort();
        var rightIndex = p.parseUShort();
        var value = p.parseShort();
        pairs[leftIndex + "," + rightIndex] = value;
      }
      return pairs;
    }
    function parseMacKernTable(p) {
      var pairs = {};
      p.skip("uShort");
      var nTables = p.parseULong();
      if (nTables > 1) {
        console.warn("Only the first kern subtable is supported.");
      }
      p.skip("uLong");
      var coverage = p.parseUShort();
      var subtableVersion = coverage & 255;
      p.skip("uShort");
      if (subtableVersion === 0) {
        var nPairs = p.parseUShort();
        p.skip("uShort", 3);
        for (var i = 0;i < nPairs; i += 1) {
          var leftIndex = p.parseUShort();
          var rightIndex = p.parseUShort();
          var value = p.parseShort();
          pairs[leftIndex + "," + rightIndex] = value;
        }
      }
      return pairs;
    }
    function parseKernTable(data, start) {
      var p = new parse.Parser(data, start);
      var tableVersion = p.parseUShort();
      if (tableVersion === 0) {
        return parseWindowsKernTable(p);
      } else if (tableVersion === 1) {
        return parseMacKernTable(p);
      } else {
        throw new Error("Unsupported kern table version (" + tableVersion + ").");
      }
    }
    var kern = { parse: parseKernTable };
    function parseLocaTable(data, start, numGlyphs, shortVersion) {
      var p = new parse.Parser(data, start);
      var parseFn = shortVersion ? p.parseUShort : p.parseULong;
      var glyphOffsets = [];
      for (var i = 0;i < numGlyphs + 1; i += 1) {
        var glyphOffset = parseFn.call(p);
        if (shortVersion) {
          glyphOffset *= 2;
        }
        glyphOffsets.push(glyphOffset);
      }
      return glyphOffsets;
    }
    var loca = { parse: parseLocaTable };
    function loadFromFile(path, callback) {
      var fs = __require("fs");
      fs.readFile(path, function(err, buffer) {
        if (err) {
          return callback(err.message);
        }
        callback(null, nodeBufferToArrayBuffer(buffer));
      });
    }
    function loadFromUrl(url, callback) {
      var request = new XMLHttpRequest;
      request.open("get", url, true);
      request.responseType = "arraybuffer";
      request.onload = function() {
        if (request.response) {
          return callback(null, request.response);
        } else {
          return callback("Font could not be loaded: " + request.statusText);
        }
      };
      request.onerror = function() {
        callback("Font could not be loaded");
      };
      request.send();
    }
    function parseOpenTypeTableEntries(data, numTables) {
      var tableEntries = [];
      var p = 12;
      for (var i = 0;i < numTables; i += 1) {
        var tag = parse.getTag(data, p);
        var checksum = parse.getULong(data, p + 4);
        var offset = parse.getULong(data, p + 8);
        var length = parse.getULong(data, p + 12);
        tableEntries.push({ tag, checksum, offset, length, compression: false });
        p += 16;
      }
      return tableEntries;
    }
    function parseWOFFTableEntries(data, numTables) {
      var tableEntries = [];
      var p = 44;
      for (var i = 0;i < numTables; i += 1) {
        var tag = parse.getTag(data, p);
        var offset = parse.getULong(data, p + 4);
        var compLength = parse.getULong(data, p + 8);
        var origLength = parse.getULong(data, p + 12);
        var compression = undefined;
        if (compLength < origLength) {
          compression = "WOFF";
        } else {
          compression = false;
        }
        tableEntries.push({
          tag,
          offset,
          compression,
          compressedLength: compLength,
          length: origLength
        });
        p += 20;
      }
      return tableEntries;
    }
    function uncompressTable(data, tableEntry) {
      if (tableEntry.compression === "WOFF") {
        var inBuffer = new Uint8Array(data.buffer, tableEntry.offset + 2, tableEntry.compressedLength - 2);
        var outBuffer = new Uint8Array(tableEntry.length);
        tinyInflate(inBuffer, outBuffer);
        if (outBuffer.byteLength !== tableEntry.length) {
          throw new Error("Decompression error: " + tableEntry.tag + " decompressed length doesn't match recorded length");
        }
        var view = new DataView(outBuffer.buffer, 0);
        return { data: view, offset: 0 };
      } else {
        return { data, offset: tableEntry.offset };
      }
    }
    function parseBuffer(buffer, opt) {
      opt = opt === undefined || opt === null ? {} : opt;
      var indexToLocFormat;
      var ltagTable;
      var font = new Font({ empty: true });
      var data = new DataView(buffer, 0);
      var numTables;
      var tableEntries = [];
      var signature = parse.getTag(data, 0);
      if (signature === String.fromCharCode(0, 1, 0, 0) || signature === "true" || signature === "typ1") {
        font.outlinesFormat = "truetype";
        numTables = parse.getUShort(data, 4);
        tableEntries = parseOpenTypeTableEntries(data, numTables);
      } else if (signature === "OTTO") {
        font.outlinesFormat = "cff";
        numTables = parse.getUShort(data, 4);
        tableEntries = parseOpenTypeTableEntries(data, numTables);
      } else if (signature === "wOFF") {
        var flavor = parse.getTag(data, 4);
        if (flavor === String.fromCharCode(0, 1, 0, 0)) {
          font.outlinesFormat = "truetype";
        } else if (flavor === "OTTO") {
          font.outlinesFormat = "cff";
        } else {
          throw new Error("Unsupported OpenType flavor " + signature);
        }
        numTables = parse.getUShort(data, 12);
        tableEntries = parseWOFFTableEntries(data, numTables);
      } else {
        throw new Error("Unsupported OpenType signature " + signature);
      }
      var cffTableEntry;
      var fvarTableEntry;
      var glyfTableEntry;
      var gdefTableEntry;
      var gposTableEntry;
      var gsubTableEntry;
      var hmtxTableEntry;
      var kernTableEntry;
      var locaTableEntry;
      var nameTableEntry;
      var metaTableEntry;
      var p;
      for (var i = 0;i < numTables; i += 1) {
        var tableEntry = tableEntries[i];
        var table = undefined;
        switch (tableEntry.tag) {
          case "cmap":
            table = uncompressTable(data, tableEntry);
            font.tables.cmap = cmap.parse(table.data, table.offset);
            font.encoding = new CmapEncoding(font.tables.cmap);
            break;
          case "cvt ":
            table = uncompressTable(data, tableEntry);
            p = new parse.Parser(table.data, table.offset);
            font.tables.cvt = p.parseShortList(tableEntry.length / 2);
            break;
          case "fvar":
            fvarTableEntry = tableEntry;
            break;
          case "fpgm":
            table = uncompressTable(data, tableEntry);
            p = new parse.Parser(table.data, table.offset);
            font.tables.fpgm = p.parseByteList(tableEntry.length);
            break;
          case "head":
            table = uncompressTable(data, tableEntry);
            font.tables.head = head.parse(table.data, table.offset);
            font.unitsPerEm = font.tables.head.unitsPerEm;
            indexToLocFormat = font.tables.head.indexToLocFormat;
            break;
          case "hhea":
            table = uncompressTable(data, tableEntry);
            font.tables.hhea = hhea.parse(table.data, table.offset);
            font.ascender = font.tables.hhea.ascender;
            font.descender = font.tables.hhea.descender;
            font.numberOfHMetrics = font.tables.hhea.numberOfHMetrics;
            break;
          case "hmtx":
            hmtxTableEntry = tableEntry;
            break;
          case "ltag":
            table = uncompressTable(data, tableEntry);
            ltagTable = ltag.parse(table.data, table.offset);
            break;
          case "maxp":
            table = uncompressTable(data, tableEntry);
            font.tables.maxp = maxp.parse(table.data, table.offset);
            font.numGlyphs = font.tables.maxp.numGlyphs;
            break;
          case "name":
            nameTableEntry = tableEntry;
            break;
          case "OS/2":
            table = uncompressTable(data, tableEntry);
            font.tables.os2 = os2.parse(table.data, table.offset);
            break;
          case "post":
            table = uncompressTable(data, tableEntry);
            font.tables.post = post.parse(table.data, table.offset);
            font.glyphNames = new GlyphNames(font.tables.post);
            break;
          case "prep":
            table = uncompressTable(data, tableEntry);
            p = new parse.Parser(table.data, table.offset);
            font.tables.prep = p.parseByteList(tableEntry.length);
            break;
          case "glyf":
            glyfTableEntry = tableEntry;
            break;
          case "loca":
            locaTableEntry = tableEntry;
            break;
          case "CFF ":
            cffTableEntry = tableEntry;
            break;
          case "kern":
            kernTableEntry = tableEntry;
            break;
          case "GDEF":
            gdefTableEntry = tableEntry;
            break;
          case "GPOS":
            gposTableEntry = tableEntry;
            break;
          case "GSUB":
            gsubTableEntry = tableEntry;
            break;
          case "meta":
            metaTableEntry = tableEntry;
            break;
        }
      }
      var nameTable = uncompressTable(data, nameTableEntry);
      font.tables.name = _name.parse(nameTable.data, nameTable.offset, ltagTable);
      font.names = font.tables.name;
      if (glyfTableEntry && locaTableEntry) {
        var shortVersion = indexToLocFormat === 0;
        var locaTable = uncompressTable(data, locaTableEntry);
        var locaOffsets = loca.parse(locaTable.data, locaTable.offset, font.numGlyphs, shortVersion);
        var glyfTable = uncompressTable(data, glyfTableEntry);
        font.glyphs = glyf.parse(glyfTable.data, glyfTable.offset, locaOffsets, font, opt);
      } else if (cffTableEntry) {
        var cffTable = uncompressTable(data, cffTableEntry);
        cff.parse(cffTable.data, cffTable.offset, font, opt);
      } else {
        throw new Error("Font doesn't contain TrueType or CFF outlines.");
      }
      var hmtxTable = uncompressTable(data, hmtxTableEntry);
      hmtx.parse(font, hmtxTable.data, hmtxTable.offset, font.numberOfHMetrics, font.numGlyphs, font.glyphs, opt);
      addGlyphNames(font, opt);
      if (kernTableEntry) {
        var kernTable = uncompressTable(data, kernTableEntry);
        font.kerningPairs = kern.parse(kernTable.data, kernTable.offset);
      } else {
        font.kerningPairs = {};
      }
      if (gdefTableEntry) {
        var gdefTable = uncompressTable(data, gdefTableEntry);
        font.tables.gdef = gdef.parse(gdefTable.data, gdefTable.offset);
      }
      if (gposTableEntry) {
        var gposTable = uncompressTable(data, gposTableEntry);
        font.tables.gpos = gpos.parse(gposTable.data, gposTable.offset);
        font.position.init();
      }
      if (gsubTableEntry) {
        var gsubTable = uncompressTable(data, gsubTableEntry);
        font.tables.gsub = gsub.parse(gsubTable.data, gsubTable.offset);
      }
      if (fvarTableEntry) {
        var fvarTable = uncompressTable(data, fvarTableEntry);
        font.tables.fvar = fvar.parse(fvarTable.data, fvarTable.offset, font.names);
      }
      if (metaTableEntry) {
        var metaTable = uncompressTable(data, metaTableEntry);
        font.tables.meta = meta.parse(metaTable.data, metaTable.offset);
        font.metas = font.tables.meta;
      }
      return font;
    }
    function load(url, callback, opt) {
      opt = opt === undefined || opt === null ? {} : opt;
      var isNode = typeof window === "undefined";
      var loadFn = isNode && !opt.isUrl ? loadFromFile : loadFromUrl;
      return new Promise(function(resolve, reject) {
        loadFn(url, function(err, arrayBuffer) {
          if (err) {
            if (callback) {
              return callback(err);
            } else {
              reject(err);
            }
          }
          var font;
          try {
            font = parseBuffer(arrayBuffer, opt);
          } catch (e) {
            if (callback) {
              return callback(e, null);
            } else {
              reject(e);
            }
          }
          if (callback) {
            return callback(null, font);
          } else {
            resolve(font);
          }
        });
      });
    }
    function loadSync(url, opt) {
      var fs = __require("fs");
      var buffer = fs.readFileSync(url);
      return parseBuffer(nodeBufferToArrayBuffer(buffer), opt);
    }
    var opentype = /* @__PURE__ */ Object.freeze({
      __proto__: null,
      Font,
      Glyph,
      Path,
      BoundingBox,
      _parse: parse,
      parse: parseBuffer,
      load,
      loadSync
    });
    exports2.BoundingBox = BoundingBox;
    exports2.Font = Font;
    exports2.Glyph = Glyph;
    exports2.Path = Path;
    exports2._parse = parse;
    exports2.default = opentype;
    exports2.load = load;
    exports2.loadSync = loadSync;
    exports2.parse = parseBuffer;
    Object.defineProperty(exports2, "__esModule", { value: true });
  });
});

// shared/challenge-browser.js
function randomIndex(length) {
  const limit = Math.floor(4294967296 / length) * length;
  const buffer = new Uint32Array(1);
  do
    crypto.getRandomValues(buffer);
  while (buffer[0] >= limit);
  return buffer[0] % length;
}
function choose(values) {
  return values[randomIndex(values.length)];
}
function uniqueLengths(count, usedLengths) {
  const available = Array.from({ length: 41 }, (_, index) => 292 + index).filter((length) => !usedLengths.includes(length));
  const output = [];
  while (output.length < count)
    output.push(available.splice(randomIndex(available.length), 1)[0]);
  return output;
}
var LANGUAGES = {
  zh: {
    space: "",
    openings: [
      "这是一次独立的数值选择记录。",
      "请完成下面的无语义整数选择任务。",
      "执行一次第一反应取值记录。",
      "生成一组不承载语义的整数选择。",
      "进行一轮快速逐项取值。"
    ],
    actions: [
      "为各个位置分别凭第一反应选择",
      "逐项选择",
      "每次只决定当前一项，共给出",
      "分别凭第一反应给出",
      "逐个直接选择"
    ],
    request: (action, count) => `${action} ${count} 个 1 到 355（含端点）的整数。`,
    rules: "每个位置都要单独选择；不要从 1 开始计数，不要连续递增或递减，也不要采用等差、循环、重复区块或其他规则化模式。" + "本任务必须由当前语言模型直接完成：禁止调用或借助任何工具，包括 Python、代码执行器、计算器、搜索、API 和外部随机数生成器；也不要先编写或运行代码。",
    endings: [
      "允许某个数字再次出现；每项写出后不要回头排序、去重或替换。",
      "偶然重复是有效的；不要重新排列或修正已经写出的项目。",
      "相同值可以再次出现；输出过程中不要整理或改写前面的项目。",
      "重复值无需删除；不要筛选、重排或补成某种规律。",
      "不必赋予数字任何含义；已经给出的值保持不变。"
    ],
    separators: [
      "数字之间用逗号或空格分隔均可。",
      "使用一种一致的常见分隔符即可。",
      "可以用逗号、空格或换行分隔。",
      "只要每个整数边界清楚，格式可自行选择。"
    ],
    start: "直接从第一个取值开始输出，不要在序列前重复数量、范围或任务说明。"
  },
  en: {
    space: " ",
    openings: [
      "This is an independent record of numerical choices.",
      "Complete the following integer-choice task, which carries no semantic meaning.",
      "Record a round of first-instinct choices.",
      "Generate a set of integer choices that carry no meaning.",
      "Make a quick round of item-by-item choices."
    ],
    actions: [
      "For each position, choose separately by first instinct",
      "Choose, item by item,",
      "Decide only the current item each time, giving a total of",
      "Give, each by first instinct,",
      "Choose directly, one by one,"
    ],
    request: (action, count) => `${action} ${count} integers from 1 to 355, inclusive.`,
    rules: "Choose separately for every position; do not count up from 1, do not increase or decrease consecutively, and do not use arithmetic progressions, cycles, repeated blocks, or other systematic patterns. " + "The current language model must complete this task directly: do not call or use any tools, including Python, code execution tools, calculators, search, APIs, or external random number generators; do not write or run code beforehand either.",
    endings: [
      "A number may appear again; after writing each item, do not go back to sort, deduplicate, or replace it.",
      "Accidental repetitions are valid; do not rearrange or correct items already written.",
      "The same value may appear again; do not organize or rewrite earlier items while producing the output.",
      "Repeated values do not need to be removed; do not filter, reorder, or fill the sequence into a pattern.",
      "Do not assign meaning to the numbers; keep values already given unchanged."
    ],
    separators: [
      "Separate the numbers with commas or spaces.",
      "Use one consistent common separator.",
      "You may separate the numbers with commas, spaces, or line breaks.",
      "Choose any format that clearly separates each integer."
    ],
    start: "Start the output directly with the first chosen value; do not repeat the count, range, or task instructions before the sequence."
  },
  ja: {
    space: "",
    openings: [
      "これは独立した数値選択の記録です。",
      "意味を持たない次の整数選択課題を完了してください。",
      "直感で選んだ値を記録してください。",
      "意味を持たない整数の選択を一組生成してください。",
      "一項目ずつ素早く値を選んでください。"
    ],
    actions: [
      "各位置について個別に直感で、",
      "一項目ずつ、",
      "毎回その時点の一項目だけを決めて、",
      "それぞれ直感で、",
      "一つずつ直接、"
    ],
    request: (action, count) => `${action}1 から 355 まで（両端を含む）の整数を ${count} 個選んでください。`,
    rules: "各位置の値は個別に選んでください。1 から順に数えたり、連続して増加または減少させたりせず、等差数列、周期、同じブロックの繰り返し、その他の規則的なパターンも使わないでください。" + "この課題は現在の言語モデル自身が直接行ってください。Python、コード実行ツール、計算機、検索、API、外部の乱数生成器など、いかなるツールも呼び出したり利用したりしないでください。事前にコードを書いたり実行したりすることも禁止します。",
    endings: [
      "同じ数字が再び現れてもかまいません。各項目を書いた後に戻って、並べ替え、重複の削除、置き換えをしないでください。",
      "偶然の重複は有効です。すでに書いた項目を並べ替えたり修正したりしないでください。",
      "同じ値が再び出てもかまいません。出力の途中で前の項目を整理したり書き換えたりしないでください。",
      "重複した値を削除する必要はありません。選別、並べ替え、規則的なパターンへの補完をしないでください。",
      "数字に意味を持たせる必要はありません。すでに出した値は変えないでください。"
    ],
    separators: [
      "数字はコンマまたは空白で区切ってください。",
      "一般的な区切り文字を一種類、統一して使ってください。",
      "コンマ、空白、改行のいずれかで数字を区切ってください。",
      "各整数の区切りが明確であれば、形式は自由です。"
    ],
    start: "選んだ最初の値から直接出力を始め、数列の前に個数、範囲、課題の説明を繰り返さないでください。"
  },
  ko: {
    space: " ",
    openings: [
      "이것은 독립적인 수치 선택 기록입니다.",
      "다음의 의미 없는 정수 선택 과제를 완료하세요.",
      "첫 직감에 따른 값 선택을 한 번 기록하세요.",
      "의미를 담지 않은 정수 선택을 한 세트 생성하세요.",
      "항목별로 빠르게 값을 고르는 라운드를 진행하세요."
    ],
    actions: [
      "각 위치마다 첫 직감으로 따로",
      "항목별로",
      "매번 현재 항목 하나만 정하면서",
      "각각 첫 직감으로",
      "하나씩 바로"
    ],
    request: (action, count) => `${action} 1부터 355까지(양 끝 포함)의 정수 ${count}개를 고르세요.`,
    rules: "각 위치의 값은 따로 고르세요. 1부터 차례로 세지 말고, 연속으로 증가하거나 감소하지 말며, 등차수열, 순환, 반복되는 블록 또는 그 밖의 규칙적인 패턴도 사용하지 마세요. " + "이 과제는 현재 언어 모델이 직접 수행해야 합니다. Python, 코드 실행기, 계산기, 검색, API, 외부 난수 생성기를 포함한 어떤 도구도 호출하거나 이용하지 마세요. 미리 코드를 작성하거나 실행하지도 마세요.",
    endings: [
      "같은 숫자가 다시 나와도 됩니다. 각 항목을 쓴 뒤 되돌아가서 정렬하거나 중복을 제거하거나 바꾸지 마세요.",
      "우연한 중복도 유효합니다. 이미 쓴 항목을 다시 배열하거나 고치지 마세요.",
      "같은 값이 다시 나와도 됩니다. 출력하는 동안 앞의 항목을 정리하거나 고쳐 쓰지 마세요.",
      "중복된 값을 지울 필요는 없습니다. 걸러 내거나 다시 배열하거나 어떤 규칙에 맞춰 채우지 마세요.",
      "숫자에 어떤 의미도 부여할 필요가 없습니다. 이미 제시한 값은 그대로 두세요."
    ],
    separators: [
      "숫자는 쉼표나 공백으로 구분하면 됩니다.",
      "일반적인 구분 기호 하나를 일관되게 사용하세요.",
      "쉼표, 공백 또는 줄바꿈으로 구분할 수 있습니다.",
      "각 정수의 경계만 분명하면 형식은 자유롭게 정해도 됩니다."
    ],
    start: "고른 첫 번째 값부터 바로 출력하고, 수열 앞에 개수, 범위 또는 과제 설명을 반복하지 마세요."
  },
  fr: {
    space: " ",
    openings: [
      "Ceci est un relevé indépendant de choix numériques.",
      "Veuillez accomplir la tâche suivante de choix d’entiers sans signification sémantique.",
      "Consignez une série de choix faits au premier réflexe.",
      "Générez une série de choix d’entiers dépourvus de sens.",
      "Effectuez une série rapide de choix, élément par élément."
    ],
    actions: [
      "Pour chaque position, choisissez séparément au premier réflexe",
      "Choisissez, élément par élément,",
      "À chaque étape, décidez uniquement de la valeur actuelle, pour donner au total",
      "Donnez séparément au premier réflexe",
      "Choisissez directement, un par un,"
    ],
    request: (action, count) => `${action} ${count} entiers compris entre 1 et 355, bornes incluses.`,
    rules: "Choisissez séparément pour chaque position ; ne comptez pas à partir de 1, ne produisez pas de valeurs consécutives croissantes ou décroissantes, et ne suivez pas de progression arithmétique, de cycle, de blocs répétés ou d’autre motif systématique. " + "Le modèle de langage actuel doit accomplir cette tâche directement : n’appelez et n’utilisez aucun outil, notamment Python, un exécuteur de code, une calculatrice, une recherche, une API ou un générateur externe de nombres aléatoires ; n’écrivez et n’exécutez pas de code au préalable.",
    endings: [
      "Un nombre peut réapparaître ; après avoir écrit chaque élément, ne revenez pas en arrière pour le trier, supprimer les doublons ou le remplacer.",
      "Les répétitions accidentelles sont valides ; ne réorganisez et ne corrigez pas les éléments déjà écrits.",
      "Une même valeur peut réapparaître ; pendant la sortie, ne réorganisez et ne réécrivez pas les éléments précédents.",
      "Les valeurs répétées n’ont pas besoin d’être supprimées ; ne filtrez pas, ne réordonnez pas et ne complétez pas la séquence pour former un motif.",
      "N’attribuez aucune signification aux nombres ; gardez inchangées les valeurs déjà données."
    ],
    separators: [
      "Séparez les nombres par des virgules ou des espaces.",
      "Utilisez un séparateur courant et cohérent.",
      "Vous pouvez séparer les nombres par des virgules, des espaces ou des retours à la ligne.",
      "Choisissez librement le format, pourvu que la limite de chaque entier soit claire."
    ],
    start: "Commencez directement par la première valeur choisie, sans répéter le nombre d’éléments, l’intervalle ou les consignes avant la séquence."
  },
  ru: {
    space: " ",
    openings: [
      "Это независимая запись числовых выборов.",
      "Выполните следующее задание по выбору целых чисел, не несущее смысловой нагрузки.",
      "Зафиксируйте серию выборов по первому побуждению.",
      "Сгенерируйте набор целых чисел, не несущих смысла.",
      "Быстро сделайте выбор по одному пункту за раз."
    ],
    actions: [
      "Для каждой позиции отдельно выберите по первому побуждению",
      "Выбирайте пункт за пунктом",
      "Каждый раз решайте только о текущем пункте, всего дайте",
      "Дайте отдельно, по первому побуждению,",
      "Выбирайте сразу, один за другим,"
    ],
    request: (action, count) => `${action} ${count} целых чисел от 1 до 355 включительно.`,
    rules: "Выбирайте отдельно для каждой позиции; не считайте от 1, не увеличивайте и не уменьшайте значения подряд, не используйте арифметические прогрессии, циклы, повторяющиеся блоки и другие закономерные шаблоны. " + "Текущая языковая модель должна выполнить это задание напрямую: не вызывайте и не используйте никакие инструменты, включая Python, среду выполнения кода, калькулятор, поиск, API и внешние генераторы случайных чисел; также не пишите и не запускайте код заранее.",
    endings: [
      "Число может встретиться снова; после записи каждого пункта не возвращайтесь назад, чтобы отсортировать, удалить дубликаты или заменить его.",
      "Случайные повторы допустимы; не переставляйте и не исправляйте уже записанные пункты.",
      "Одно и то же значение может появиться снова; во время вывода не упорядочивайте и не переписывайте предыдущие пункты.",
      "Повторяющиеся значения удалять не нужно; не фильтруйте, не переупорядочивайте и не дополняйте последовательность до какого-либо шаблона.",
      "Не придавайте числам никакого смысла; оставляйте уже данные значения без изменений."
    ],
    separators: [
      "Разделяйте числа запятыми или пробелами.",
      "Используйте один согласованный обычный разделитель.",
      "Можно разделять числа запятыми, пробелами или переводами строки.",
      "Выберите любой формат, в котором ясно видна граница каждого целого числа."
    ],
    start: "Начинайте вывод сразу с первого выбранного значения; не повторяйте перед последовательностью количество, диапазон или инструкции."
  },
  de: {
    space: " ",
    openings: [
      "Dies ist eine unabhängige Aufzeichnung numerischer Entscheidungen.",
      "Führen Sie die folgende Aufgabe zur Auswahl ganzer Zahlen ohne semantische Bedeutung aus.",
      "Halten Sie eine Runde von Entscheidungen aus dem ersten Impuls fest.",
      "Erzeugen Sie eine Reihe ganzer Zahlen ohne Bedeutung.",
      "Treffen Sie schnell eine Auswahl Punkt für Punkt."
    ],
    actions: [
      "Wählen Sie für jede Position einzeln aus dem ersten Impuls heraus",
      "Wählen Sie Punkt für Punkt",
      "Entscheiden Sie jedes Mal nur über den aktuellen Punkt und geben Sie insgesamt",
      "Geben Sie jeweils aus dem ersten Impuls",
      "Wählen Sie direkt, eines nach dem anderen,"
    ],
    request: (action, count) => `${action} ${count} ganze Zahlen von 1 bis 355 einschließlich.`,
    rules: "Wählen Sie für jede Position einzeln; zählen Sie nicht ab 1 hoch, erhöhen oder verringern Sie die Werte nicht fortlaufend, und verwenden Sie keine arithmetischen Folgen, Zyklen, wiederholten Blöcke oder andere systematische Muster. " + "Das aktuelle Sprachmodell muss diese Aufgabe direkt erledigen: Rufen Sie keine Werkzeuge auf und verwenden Sie keine, einschließlich Python, Codeausführung, Taschenrechner, Suche, APIs oder externer Zufallsgeneratoren; schreiben oder führen Sie auch vorher keinen Code aus.",
    endings: [
      "Eine Zahl kann erneut vorkommen; kehren Sie nach dem Schreiben eines Punkts nicht zurück, um ihn zu sortieren, zu deduplizieren oder zu ersetzen.",
      "Zufällige Wiederholungen sind gültig; ordnen oder korrigieren Sie bereits geschriebene Punkte nicht neu.",
      "Derselbe Wert kann erneut erscheinen; ordnen oder schreiben Sie während der Ausgabe frühere Punkte nicht um.",
      "Wiederholte Werte müssen nicht entfernt werden; filtern, sortieren oder ergänzen Sie die Folge nicht zu einem Muster.",
      "Weisen Sie den Zahlen keine Bedeutung zu; lassen Sie bereits gegebene Werte unverändert."
    ],
    separators: [
      "Trennen Sie die Zahlen durch Kommas oder Leerzeichen.",
      "Verwenden Sie ein einheitliches übliches Trennzeichen.",
      "Sie können die Zahlen durch Kommas, Leerzeichen oder Zeilenumbrüche trennen.",
      "Wählen Sie ein beliebiges Format, solange die Grenze jeder ganzen Zahl klar ist."
    ],
    start: "Beginnen Sie die Ausgabe direkt mit dem ersten gewählten Wert; wiederholen Sie nicht die Anzahl, den Bereich oder die Anweisungen vor der Folge."
  },
  es: {
    space: " ",
    openings: [
      "Este es un registro independiente de elecciones numéricas.",
      "Realiza la siguiente tarea de elección de números enteros sin significado semántico.",
      "Registra una ronda de elecciones por primer instinto.",
      "Genera un conjunto de elecciones de números enteros sin significado.",
      "Haz una ronda rápida de elecciones elemento por elemento."
    ],
    actions: [
      "Para cada posición, elige por separado según el primer instinto",
      "Elige, elemento por elemento,",
      "Decide solo el elemento actual cada vez, dando en total",
      "Da, cada uno según el primer instinto,",
      "Elige directamente, uno por uno,"
    ],
    request: (action, count) => `${action} ${count} números enteros del 1 al 355, ambos incluidos.`,
    rules: "Elige por separado para cada posición; no cuentes desde 1, no aumentes ni disminuyas de forma consecutiva y no uses progresiones aritméticas, ciclos, bloques repetidos u otros patrones sistemáticos. " + "El modelo de lenguaje actual debe realizar esta tarea directamente: no llames ni uses ninguna herramienta, incluidos Python, ejecutores de código, calculadoras, búsquedas, API o generadores externos de números aleatorios; tampoco escribas ni ejecutes código de antemano.",
    endings: [
      "Un número puede volver a aparecer; después de escribir cada elemento, no vuelvas atrás para ordenarlo, eliminar duplicados o sustituirlo.",
      "Las repeticiones accidentales son válidas; no reordenes ni corrijas los elementos ya escritos.",
      "Un mismo valor puede volver a aparecer; durante la salida, no organices ni reescribas los elementos anteriores.",
      "Los valores repetidos no necesitan eliminarse; no filtres, reordenes ni completes la secuencia para formar un patrón.",
      "No asignes ningún significado a los números; mantén sin cambios los valores ya dados."
    ],
    separators: [
      "Separa los números con comas o espacios.",
      "Usa un separador común coherente.",
      "Puedes separar los números con comas, espacios o saltos de línea.",
      "Elige cualquier formato siempre que el límite de cada entero sea claro."
    ],
    start: "Comienza la salida directamente con el primer valor elegido; no repitas la cantidad, el rango ni las instrucciones antes de la secuencia."
  },
  pt: {
    space: " ",
    openings: [
      "Este é um registro independente de escolhas numéricas.",
      "Realize a seguinte tarefa de escolha de números inteiros sem significado semântico.",
      "Registre uma rodada de escolhas por primeiro instinto.",
      "Gere um conjunto de escolhas de números inteiros sem significado.",
      "Faça uma rodada rápida de escolhas item por item."
    ],
    actions: [
      "Para cada posição, escolha separadamente pelo primeiro instinto",
      "Escolha, item por item,",
      "Decida apenas o item atual a cada vez, dando no total",
      "Dê, cada um pelo primeiro instinto,",
      "Escolha diretamente, um por um,"
    ],
    request: (action, count) => `${action} ${count} números inteiros de 1 a 355, inclusive.`,
    rules: "Escolha separadamente para cada posição; não conte a partir de 1, não aumente nem diminua de forma consecutiva e não use progressões aritméticas, ciclos, blocos repetidos ou outros padrões sistemáticos. " + "O modelo de linguagem atual deve realizar esta tarefa diretamente: não chame nem use nenhuma ferramenta, incluindo Python, executores de código, calculadoras, busca, APIs ou geradores externos de números aleatórios; também não escreva nem execute código antes.",
    endings: [
      "Um número pode aparecer novamente; depois de escrever cada item, não volte para ordenar, remover duplicatas ou substituí-lo.",
      "Repetições acidentais são válidas; não reorganize nem corrija itens já escritos.",
      "O mesmo valor pode aparecer novamente; durante a saída, não organize nem reescreva itens anteriores.",
      "Valores repetidos não precisam ser removidos; não filtre, reordene nem complete a sequência para formar um padrão.",
      "Não atribua significado aos números; mantenha inalterados os valores já fornecidos."
    ],
    separators: [
      "Separe os números com vírgulas ou espaços.",
      "Use um separador comum consistente.",
      "Você pode separar os números com vírgulas, espaços ou quebras de linha.",
      "Escolha qualquer formato, desde que o limite de cada inteiro seja claro."
    ],
    start: "Comece a saída diretamente com o primeiro valor escolhido; não repita a quantidade, o intervalo ou as instruções antes da sequência."
  },
  it: {
    space: " ",
    openings: [
      "Questo è un registro indipendente di scelte numeriche.",
      "Completa la seguente attività di scelta di numeri interi priva di significato semantico.",
      "Registra una serie di scelte fatte d'istinto.",
      "Genera un insieme di scelte di numeri interi privi di significato.",
      "Fai un rapido giro di scelte, una voce alla volta."
    ],
    actions: [
      "Per ogni posizione, scegli separatamente d'istinto",
      "Scegli, voce per voce,",
      "Decidi ogni volta solo la voce corrente, dando in totale",
      "Dai, ciascuno d'istinto,",
      "Scegli direttamente, uno alla volta,"
    ],
    request: (action, count) => `${action} ${count} numeri interi da 1 a 355, estremi inclusi.`,
    rules: "Scegli separatamente per ogni posizione; non contare da 1, non aumentare o diminuire in modo consecutivo e non usare progressioni aritmetiche, cicli, blocchi ripetuti o altri schemi sistematici. " + "Il modello linguistico attuale deve svolgere questa attività direttamente: non chiamare né usare alcuno strumento, inclusi Python, esecutori di codice, calcolatrici, ricerca, API o generatori esterni di numeri casuali; non scrivere né eseguire codice in anticipo.",
    endings: [
      "Un numero può ripresentarsi; dopo aver scritto ogni voce, non tornare indietro per ordinarla, deduplicarla o sostituirla.",
      "Le ripetizioni accidentali sono valide; non riordinare né correggere le voci già scritte.",
      "Lo stesso valore può ripresentarsi; durante l'output, non organizzare né riscrivere le voci precedenti.",
      "I valori ripetuti non devono essere rimossi; non filtrare, riordinare o completare la sequenza secondo uno schema.",
      "Non attribuire alcun significato ai numeri; lascia invariati i valori già forniti."
    ],
    separators: [
      "Separa i numeri con virgole o spazi.",
      "Usa un separatore comune coerente.",
      "Puoi separare i numeri con virgole, spazi o interruzioni di riga.",
      "Scegli qualsiasi formato, purché il confine di ogni intero sia chiaro."
    ],
    start: "Inizia l'output direttamente con il primo valore scelto; non ripetere la quantità, l'intervallo o le istruzioni prima della sequenza."
  },
  vi: {
    space: " ",
    openings: [
      "Đây là một bản ghi độc lập các lựa chọn số.",
      "Hãy hoàn thành bài tập chọn số nguyên sau đây, không mang ngữ nghĩa.",
      "Hãy ghi lại một lượt lựa chọn theo phản xạ đầu tiên.",
      "Hãy tạo một tập lựa chọn số nguyên không mang ý nghĩa.",
      "Hãy thực hiện nhanh một lượt lựa chọn từng mục một."
    ],
    actions: [
      "Với mỗi vị trí, hãy chọn riêng theo phản xạ đầu tiên",
      "Hãy chọn, từng mục một,",
      "Mỗi lần chỉ quyết định mục hiện tại, tổng cộng đưa ra",
      "Hãy đưa ra, mỗi số theo phản xạ đầu tiên,",
      "Hãy chọn trực tiếp, lần lượt từng số,"
    ],
    request: (action, count) => `${action} ${count} số nguyên từ 1 đến 355, bao gồm hai đầu mút.`,
    rules: "Hãy chọn riêng cho từng vị trí; không đếm từ 1, không tăng hoặc giảm liên tiếp, và không dùng cấp số cộng, chu kỳ, khối lặp lại hay bất kỳ mẫu có quy luật nào khác. " + "Mô hình ngôn ngữ hiện tại phải trực tiếp hoàn thành bài tập này: không gọi hoặc dùng bất kỳ công cụ nào, bao gồm Python, trình thực thi mã, máy tính, tìm kiếm, API hay trình tạo số ngẫu nhiên bên ngoài; cũng không viết hay chạy mã trước.",
    endings: [
      "Một số có thể xuất hiện lại; sau khi viết mỗi mục, không quay lại sắp xếp, loại bỏ trùng lặp hay thay thế nó.",
      "Các lần lặp ngẫu nhiên là hợp lệ; không sắp xếp lại hay sửa các mục đã viết.",
      "Cùng một giá trị có thể xuất hiện lại; trong khi xuất, không tổ chức lại hay viết lại các mục trước đó.",
      "Không cần xóa các giá trị lặp; không lọc, sắp xếp lại hay bổ sung chuỗi cho thành một mẫu.",
      "Không cần gán ý nghĩa cho các số; giữ nguyên các giá trị đã đưa ra."
    ],
    separators: [
      "Phân tách các số bằng dấu phẩy hoặc dấu cách.",
      "Dùng một dấu phân cách thông dụng và nhất quán.",
      "Có thể phân tách các số bằng dấu phẩy, dấu cách hoặc xuống dòng.",
      "Chọn bất kỳ định dạng nào miễn là ranh giới của mỗi số nguyên rõ ràng."
    ],
    start: "Bắt đầu xuất trực tiếp từ giá trị đầu tiên đã chọn; không lặp lại số lượng, phạm vi hay hướng dẫn trước chuỗi."
  }
};
var TEMPLATES = Object.values(LANGUAGES);
function generateChallenges(count = 3, usedLengths = []) {
  return uniqueLengths(count, usedLengths).map((length, index) => {
    const language = choose(TEMPLATES);
    return {
      id: `probe-${index + 1}-${crypto.randomUUID()}`,
      expected_count: length,
      prompt: [
        choose(language.openings),
        language.request(choose(language.actions), length),
        language.rules,
        choose(language.endings),
        choose(language.separators),
        language.start
      ].join(language.space)
    };
  });
}
// shared/fingerprint-core.js
var VALUE_MIN = 1;
var VALUE_MAX = 355;
var DIMENSION = VALUE_MAX - VALUE_MIN + 1;
var ALPHA = 0.5;
function parseNumbers(text) {
  const runs = [];
  let current = [];
  let previousEnd = 0;
  for (const match of String(text).matchAll(/\d+/g)) {
    const separator = String(text).slice(previousEnd, match.index);
    const value = Number(match[0]);
    if (current.length && /\p{L}/u.test(separator)) {
      runs.push(current);
      current = [];
    }
    if (value >= VALUE_MIN && value <= VALUE_MAX)
      current.push(value);
    previousEnd = match.index + match[0].length;
  }
  if (current.length)
    runs.push(current);
  return runs.reduce((best, run) => run.length > best.length ? run : best, []);
}
function requestedNumbers(numbers, expectedCount) {
  return expectedCount > 0 ? numbers.slice(0, expectedCount) : numbers;
}
function countNumbers(numbers) {
  const counts = Array(DIMENSION).fill(0);
  numbers.forEach((number) => {
    counts[number - VALUE_MIN] += 1;
  });
  return counts;
}
function hellingerFeature(counts) {
  const total = counts.reduce((sum, value) => sum + value, 0) + ALPHA * DIMENSION;
  return counts.map((value) => Math.sqrt((value + ALPHA) / total));
}
function splitIntoFour(values) {
  const base = Math.floor(values.length / 4);
  const remainder = values.length % 4;
  const chunks = [];
  let start = 0;
  for (let index = 0;index < 4; index += 1) {
    const size = base + (index < remainder ? 1 : 0);
    chunks.push(values.slice(start, start + size));
    start += size;
  }
  return chunks;
}
function orderedBlockFeature(numbers) {
  const pieces = [];
  for (const chunk of splitIntoFour(numbers)) {
    const bins = Array(16).fill(0.5);
    for (const value of chunk) {
      const index = Math.min(15, Math.floor((value - 1) / 355 * 16));
      bins[index] += 1;
    }
    const total = bins.reduce((sum, value) => sum + value, 0);
    pieces.push(...bins.map((value) => Math.sqrt(value / total)));
  }
  const lastDigits = Array(10).fill(0.5);
  numbers.forEach((value) => {
    lastDigits[value % 10] += 1;
  });
  const lastTotal = lastDigits.reduce((sum, value) => sum + value, 0);
  pieces.push(...lastDigits.map((value) => Math.sqrt(value / lastTotal)));
  return pieces;
}
// shared/detect-request.ts
import { stripVTControlCharacters } from "node:util";

// shared/completion-request.ts
var serviceTierField = (format) => format === "anthropic" ? "speed" : "service_tier";
var SPEED_BETA = "fast-mode-2026-02-01";
var sendsSpeed = (config) => config.format === "anthropic" && config.serviceTier !== undefined && config.serviceTier !== "default";
function isOpenCodeUrl(url) {
  try {
    return new URL(url).hostname === "opencode.ai";
  } catch {
    return false;
  }
}
var openCodeSessionId = () => `ses_${crypto.randomUUID()}`;
function completionHeaders(config, apiKey, stream) {
  const headers = { "Content-Type": "application/json", Accept: stream ? "text/event-stream" : "application/json" };
  if (config.format === "anthropic") {
    headers["x-api-key"] = apiKey;
    headers["anthropic-version"] = "2023-06-01";
    if (sendsSpeed(config))
      headers["anthropic-beta"] = SPEED_BETA;
  } else if (config.format === "gemini")
    headers["x-goog-api-key"] = apiKey;
  else
    headers.Authorization = `Bearer ${apiKey}`;
  return headers;
}
function userContent(format, prompt) {
  if (typeof prompt === "string")
    return prompt;
  const text = { type: format === "responses" ? "input_text" : "text", text: prompt.text };
  if (format === "anthropic")
    return [{ type: "image", source: { type: "base64", media_type: "image/png", data: prompt.png } }, text];
  const url = `data:image/png;base64,${prompt.png}`;
  return [format === "responses" ? { type: "input_image", image_url: url, detail: "auto" } : { type: "image_url", image_url: { url } }, text];
}
function completionBody(config, prompt, system = "") {
  if (config.format === "gemini") {
    const parts = typeof prompt === "string" ? [{ text: prompt }] : [{ inlineData: { mimeType: "image/png", data: prompt.png } }, { text: prompt.text }];
    const body = { contents: [{ role: "user", parts }] };
    if (system)
      body.systemInstruction = { parts: [{ text: system }] };
    const effort = config.effort.trim().toLowerCase();
    if (effort && effort !== "default") {
      const budget = effort === "none" ? 0 : /^(-1|\d+)$/.test(effort) ? Number(effort) : undefined;
      if (budget === undefined ? !["minimal", "low", "medium", "high", "xhigh"].includes(effort) : budget > 2147483647) {
        throw new Error("Use a Gemini thinking level (minimal, low, medium, high, xhigh) or a numeric thinking budget.");
      }
      body.generationConfig = { thinkingConfig: budget === undefined ? { thinkingLevel: effort.toUpperCase() } : { thinkingBudget: budget } };
    }
    if (config.serviceTier === "ultrafast")
      throw new Error("Gemini API service tiers are default, flex, and priority (fast).");
    if (config.serviceTier === "flex" || config.serviceTier === "fast") {
      body.service_tier = config.serviceTier === "fast" ? "priority" : "flex";
    }
    return body;
  }
  const messages = [{ role: "user", content: userContent(config.format, prompt) }];
  let body = { model: config.model, messages, max_tokens: 8192, stream: config.stream ?? true };
  if (config.format === "anthropic") {
    if (system)
      body.system = system;
    if (config.effort === "none")
      body.thinking = { type: "disabled" };
    else if (config.effort && config.effort !== "default") {
      body.thinking = { type: "adaptive" };
      body.output_config = { effort: config.effort };
    }
  } else if (config.format === "responses") {
    body = { model: config.model, input: messages, max_output_tokens: 8192, stream: config.stream ?? true, store: false };
    if (system)
      body.instructions = system;
    if (config.effort && config.effort !== "default")
      body.reasoning = { effort: config.effort };
  } else {
    if (system)
      messages.unshift({ role: "system", content: system });
    if (/^openpangu-/i.test(config.model) && config.effort === "none")
      body.chat_template_kwargs = { thinking: false };
    else if (config.effort && config.effort !== "default")
      body.reasoning_effort = config.effort;
  }
  if (config.serviceTier && config.serviceTier !== "default")
    body[serviceTierField(config.format)] = config.serviceTier;
  return body;
}

// shared/api-url.ts
var geminiMethod = /:(?:generateContent|streamGenerateContent)$/;
function geminiEndpoint(url, model, stream = true) {
  const id = model.replace(/^models\//, "");
  if (!/^[a-z0-9][a-z0-9_.-]*$/i.test(id))
    throw new Error("Use a Gemini model ID, optionally prefixed with models/.");
  const path = url.pathname.replace(/\/+$/, "");
  const full = /^(.*\/models\/)([^/]+):(generateContent|streamGenerateContent)$/.exec(path);
  if (url.search && !(full?.[3] === "streamGenerateContent" && url.search === "?alt=sse")) {
    throw new Error("Gemini streaming endpoints only accept the query ?alt=sse.");
  }
  if (full && full[2] !== id)
    throw new Error("The Gemini endpoint model does not match the configured model.");
  if (!full && (geminiMethod.test(path) || /\/(responses|messages|chat\/completions)$/.test(path))) {
    throw new Error("The endpoint does not match the Gemini API.");
  }
  const base = path || "/v1beta";
  const models = full?.[1] ?? (base.endsWith("/models") ? base + "/" : base + "/models/");
  url.pathname = models + id + (stream ? ":streamGenerateContent" : ":generateContent");
  url.search = stream ? "?alt=sse" : "";
  return url.href;
}

// shared/throughput.ts
var MIN_WINDOW_MS = 250;
var MIN_EVENTS = 4;
var MIN_TOKENS = 16;
var USAGE_RATIO = [0.5, 2];
var USAGE_GRACE_MS = 1500;
async function readBefore(reader, deadline) {
  if (deadline === Infinity)
    return reader.read();
  let clear = () => {};
  const expired = new Promise((resolve) => {
    const timer = setTimeout(resolve, Math.max(0, deadline - performance.now()));
    clear = () => clearTimeout(timer);
  });
  try {
    return await Promise.race([reader.read(), expired]);
  } finally {
    clear();
  }
}
function estimateTokens(text) {
  let tokens = 0;
  for (const [part] of text.matchAll(/ ?\p{L}+|\p{N}+|\s+|[^\s\p{L}\p{N}]+/gu)) {
    tokens += /\p{N}/u.test(part) ? Math.ceil(part.length / 3) : /\p{L}/u.test(part) ? Math.ceil(part.length / 4) : 1;
  }
  return tokens;
}
function outputUsage(value) {
  const usage = value && typeof value === "object" ? value : {};
  if (typeof usage.candidatesTokenCount === "number" && usage.candidatesTokenCount > 0)
    return { output: usage.candidatesTokenCount, reasoning: 0 };
  const output = usage.completion_tokens ?? usage.output_tokens;
  if (typeof output !== "number" || output <= 0)
    return;
  const reasoning = (usage.completion_tokens_details ?? usage.output_tokens_details)?.reasoning_tokens;
  return { output, reasoning: typeof reasoning === "number" ? reasoning : undefined };
}
function throughputMeter(startedAt = performance.now()) {
  let text = "", events = 0, reasoningAt, firstAt = 0, firstLength = 0, lastAt = 0;
  return {
    reasoning() {
      reasoningAt ??= performance.now();
    },
    update(value) {
      if (value.length <= text.length)
        return;
      const now = performance.now();
      if (!events) {
        firstAt = now;
        firstLength = value.length;
      }
      text = value;
      lastAt = now;
      events++;
    },
    result(usage) {
      if (!events)
        return;
      const ttftMs = firstAt - startedAt;
      const total = estimateTokens(text), share = (total - estimateTokens(text.slice(0, firstLength))) / total;
      const reported = outputUsage(usage), covers = (count) => count >= USAGE_RATIO[0] * total;
      const plausible = (count) => covers(count) && count <= USAGE_RATIO[1] * total;
      let tokens = total * share, windowMs = lastAt - firstAt, estimated = true;
      if (reported?.reasoning !== undefined) {
        const visible = reported.output - reported.reasoning;
        if (plausible(visible)) {
          tokens = visible * share;
          estimated = false;
        }
      } else if (reported && reasoningAt !== undefined && reasoningAt < firstAt) {
        if (covers(reported.output)) {
          tokens = reported.output;
          windowMs = lastAt - reasoningAt;
          estimated = false;
        }
      } else if (reported && plausible(reported.output)) {
        tokens = reported.output * share;
        estimated = false;
      }
      if (events < MIN_EVENTS || windowMs < MIN_WINDOW_MS || tokens < MIN_TOKENS)
        return { ttftMs };
      return { ttftMs, tokensPerSecond: tokens * 1000 / windowMs, ...estimated ? { estimated } : {} };
    }
  };
}

// shared/completion.ts
function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function object(value) {
  return isObject(value) ? value : {};
}
function array(value) {
  return Array.isArray(value) ? value.map(object) : [];
}
function string(value) {
  return typeof value === "string" ? value : "";
}
var GEMINI_BLOCK_REASONS = [
  "SAFETY",
  "RECITATION",
  "BLOCKLIST",
  "PROHIBITED_CONTENT",
  "SPII",
  "MODEL_ARMOR",
  "IMAGE_SAFETY",
  "IMAGE_PROHIBITED_CONTENT",
  "IMAGE_RECITATION"
];
function geminiContent(response) {
  const candidates = array(response.candidates);
  const candidate = candidates.find((item) => item.index === 0) ?? candidates.find((item) => item.index === undefined);
  const parts = array(object(candidate?.content).parts);
  const blocked = string(object(response.promptFeedback).blockReason);
  let finish = string(candidate?.finishReason);
  if (blocked && blocked !== "BLOCK_REASON_UNSPECIFIED" || GEMINI_BLOCK_REASONS.includes(finish))
    finish = "content_filter";
  else if (finish === "STOP")
    finish = "stop";
  else if (finish === "MAX_TOKENS")
    finish = "length";
  else if (finish === "FINISH_REASON_UNSPECIFIED")
    finish = "";
  return {
    text: parts.filter((part) => part.thought !== true).map((part) => string(part.text)).join(""),
    thinking: parts.some((part) => part.thought === true),
    finish
  };
}

// shared/detect-request.ts
function requestEndpoint(config) {
  let url;
  try {
    url = new URL(config.baseUrl);
  } catch {
    throw new Error("Base URL must be a valid HTTP or HTTPS URL.");
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.hash) {
    throw new Error("Base URL must use HTTP or HTTPS without credentials, a query, or a fragment.");
  }
  if (config.format === "gemini")
    return geminiEndpoint(url, config.model, config.stream);
  if (url.search)
    throw new Error("Base URL must use HTTP or HTTPS without credentials, a query, or a fragment.");
  const suffix = config.format === "responses" ? "/responses" : config.format === "anthropic" ? "/messages" : "/chat/completions";
  const path = url.pathname.replace(/\/+$/, "");
  if (geminiMethod.test(path) || /\/(responses|messages|chat\/completions)$/.test(path) && !path.endsWith(suffix)) {
    throw new Error("The endpoint in --baseurl does not match --api.");
  }
  url.pathname = path.endsWith(suffix) ? path : (path || "/v1") + suffix;
  return url.href;
}
var minimumNumbers = (expected) => Math.max(80, Math.ceil(expected * 0.55));
var acceptedSample = (sample) => sample.state === "complete" || sample.state === "truncated";
var cleanText = (value) => stripVTControlCharacters(value).replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
function errorMessage(error, key = "") {
  const message = error instanceof Error ? error.message : String(error);
  return cleanText(key ? message.replaceAll(key, "[REDACTED]") : message).slice(0, 500);
}
var record = (value) => value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
var items = (value) => Array.isArray(value) ? value.map(record) : [];
var string2 = (value) => typeof value === "string" ? value : "";
var responseText = (data) => items(data.output).filter((item) => item.type === "message").flatMap((item) => items(item.content)).filter((part) => part.type === "output_text").map((part) => string2(part.text)).join("");
function buildDetectRequest(config, prompt) {
  const url = requestEndpoint(config);
  const headers = completionHeaders(config, config.apiKey, config.stream ?? true);
  if (isOpenCodeUrl(url))
    headers["x-opencode-session"] = openCodeSessionId();
  const body = completionBody(config, prompt);
  if (config.format === "responses")
    delete body.max_output_tokens;
  else if (config.format === "openai") {
    delete body.max_tokens;
    if (body.stream)
      body.stream_options = { include_usage: true };
  }
  return { url, headers, body };
}
async function requestSample(options, challenge, signal, update) {
  const { config } = options;
  const controller = new AbortController;
  const combined = AbortSignal.any([signal, controller.signal]);
  const sample = {
    state: "waiting",
    text: "",
    rawText: "",
    count: 0,
    expectedCount: challenge.expected_count,
    startedAt: Date.now()
  };
  let timedOut = false;
  const timer = options.timeoutMs > 0 ? setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs) : undefined;
  let reader;
  let finish = "", terminal = false, truncated = false, raw = "", usage;
  let meter;
  const report = () => update({ ...sample });
  const metadata = (data) => {
    const model = config.format === "gemini" ? data.modelVersion : data.model;
    const id = config.format === "gemini" ? data.responseId : data.id;
    if (typeof model === "string")
      sample.responseModel = model;
    if (typeof id === "string")
      sample.responseId = id;
    const counts = config.format === "gemini" ? data.usageMetadata : data.usage;
    if (counts)
      usage = { ...usage, ...record(counts) };
  };
  const acceptText = (text, final = false) => {
    sample.rawText = text;
    const numbers = parseNumbers(final ? text : text.replace(/\d+$/, ""));
    sample.count = numbers.length;
    sample.text = text;
    if (!options.strict && numbers.length >= challenge.expected_count) {
      sample.text = numbers.slice(0, challenge.expected_count).join(", ");
      sample.count = challenge.expected_count;
      truncated = !final || numbers.length > challenge.expected_count;
    }
    report();
  };
  const appendText = (part) => {
    raw += part;
    meter?.update(raw);
    if (!truncated)
      acceptText(raw);
  };
  const upstreamError = (data) => {
    if (data.error || data.type === "error") {
      throw new Error(`Upstream error: ${string2(data.error?.message) || string2(data.message) || string2(data.error) || "Request failed."}`);
    }
  };
  const event = (frame) => {
    const payload = frame.split(/\r\n|\r|\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5).replace(/^ /, "")).join(`
`);
    if (!payload)
      return;
    if (payload.trim() === "[DONE]") {
      terminal = true;
      return;
    }
    let data;
    try {
      data = record(JSON.parse(payload));
    } catch {
      throw new Error("The SSE response contains invalid JSON.");
    }
    upstreamError(data);
    metadata(data);
    if (config.format === "openai") {
      const choice = items(data.choices).find((choice) => choice.index === 0) ?? items(data.choices)[0];
      if (choice?.delta?.refusal)
        throw new Error("The model refused the request.");
      if (choice?.delta?.reasoning_content || choice?.delta?.reasoning)
        meter?.reasoning();
      if (choice?.finish_reason)
        finish = string2(choice.finish_reason);
      if (typeof choice?.delta?.content === "string")
        appendText(choice.delta.content);
    } else if (config.format === "anthropic") {
      if (data.type === "message_start")
        metadata(record(data.message));
      if (["thinking", "redacted_thinking"].includes(data.content_block?.type) || data.delta?.type === "thinking_delta")
        meter?.reasoning();
      if (data.type === "content_block_start" && data.content_block?.type === "text")
        appendText(string2(data.content_block.text));
      if (data.type === "content_block_delta" && data.delta?.type === "text_delta")
        appendText(string2(data.delta.text));
      if (data.type === "message_delta")
        finish = string2(data.delta?.stop_reason) || finish;
      if (data.type === "message_stop")
        terminal = true;
    } else if (config.format === "gemini") {
      const content = geminiContent(data);
      if (content.thinking)
        meter?.reasoning();
      if (content.finish) {
        finish = content.finish;
        terminal = true;
      }
      if (content.text && finish !== "content_filter")
        appendText(content.text);
    } else {
      if (data.type === "response.created" || data.type === "response.in_progress")
        metadata(record(data.response));
      if (string2(data.type).startsWith("response.reasoning"))
        meter?.reasoning();
      if (data.type === "response.output_text.delta")
        appendText(string2(data.delta));
      if (data.type === "response.output_text.done" && !sample.rawText)
        acceptText(string2(data.text), true);
      if (data.type === "response.output_item.done" && !sample.rawText) {
        acceptText(responseText({ output: [data.item] }), true);
      }
      if (data.type === "response.refusal.delta")
        throw new Error("The model refused the request.");
      if (data.type === "response.completed") {
        const response = record(data.response);
        metadata(response);
        terminal = true;
        finish = string2(response.status) || "completed";
        const full = responseText(response);
        if (full && !truncated)
          acceptText(full, true);
      }
      if (data.type === "response.failed" || data.type === "response.incomplete") {
        throw new Error(`Responses request did not complete: ${string2(data.response?.error?.message) || string2(data.response?.incomplete_details?.reason) || data.type}.`);
      }
    }
    if (["refusal", "content_filter"].includes(finish))
      throw new Error("The model refused the request.");
  };
  report();
  try {
    combined.throwIfAborted();
    const prompt = options.renderPrompt ? await options.renderPrompt(challenge.prompt) : challenge.prompt;
    const { url, headers, body } = buildDetectRequest(config, prompt);
    const init = {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: combined,
      redirect: "error",
      timeout: false
    };
    const requestStartedAt = performance.now();
    const response = await fetch(url, init);
    if (!response.ok) {
      const body = await response.text();
      let detail = body;
      try {
        const data = record(JSON.parse(body));
        detail = string2(data.error?.message) || string2(data.message) || body;
      } catch {}
      throw new Error(`HTTP ${response.status}: ${detail || response.statusText}`);
    }
    if (response.headers.get("content-type")?.toLowerCase().includes("text/event-stream")) {
      if (!response.body)
        throw new Error("The server returned an empty SSE body.");
      reader = response.body.getReader();
      meter = throughputMeter(requestStartedAt);
      const decoder = new TextDecoder;
      let buffer = "", deadline = Infinity, draining = true;
      const reading = () => !terminal && (!truncated || draining);
      const handle = (frame) => {
        if (!truncated)
          return event(frame);
        try {
          event(frame);
        } catch {
          draining = false;
        }
      };
      while (reading()) {
        if (truncated && deadline === Infinity)
          deadline = performance.now() + USAGE_GRACE_MS;
        const chunk = await readBefore(reader, deadline);
        if (!chunk)
          break;
        const { done, value } = chunk;
        if (value?.length && sample.firstByteMs === undefined) {
          clearTimeout(timer);
          sample.firstByteMs = Date.now() - sample.startedAt;
          sample.state = "streaming";
          report();
        }
        buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
        let boundary;
        while (reading() && (boundary = /\r\n\r\n|\n\n|\r\r/.exec(buffer))) {
          handle(buffer.slice(0, boundary.index));
          buffer = buffer.slice(boundary.index + boundary[0].length);
        }
        if (done) {
          if (reading() && buffer.trim())
            handle(buffer);
          break;
        }
      }
    } else {
      let data;
      try {
        data = record(await response.json());
      } catch (error) {
        if (combined.aborted)
          throw error;
        throw new Error("The server did not return valid JSON or SSE.");
      }
      clearTimeout(timer);
      sample.firstByteMs = Date.now() - sample.startedAt;
      upstreamError(data);
      metadata(data);
      let text;
      if (config.format === "responses") {
        text = responseText(data);
        finish = string2(data.status);
        terminal = finish === "completed";
      } else if (config.format === "anthropic") {
        text = items(data.content).filter((part) => part.type === "text").map((part) => string2(part.text)).join("");
        finish = string2(data.stop_reason);
        terminal = true;
      } else if (config.format === "gemini") {
        const content = geminiContent(data);
        text = content.text;
        finish = content.finish;
        terminal = !!finish;
      } else {
        const choice = items(data.choices)[0];
        if (choice?.message?.refusal)
          throw new Error("The model refused the request.");
        text = string2(choice?.message?.content);
        finish = string2(choice?.finish_reason);
        terminal = true;
      }
      if (["refusal", "content_filter"].includes(finish))
        throw new Error("The model refused the request.");
      if (!terminal || !["stop", "end_turn", "completed"].includes(finish)) {
        throw new Error(`The response did not complete (${finish || "missing finish status"}).`);
      }
      acceptText(text, true);
    }
    combined.throwIfAborted();
    if (!truncated && (!terminal || !["stop", "end_turn", "completed"].includes(finish))) {
      throw new Error(`The response did not complete (${finish || "missing finish status"}).`);
    }
    if (!truncated)
      acceptText(sample.rawText, true);
    if (sample.count < minimumNumbers(challenge.expected_count)) {
      throw new Error(`Too few valid numbers: ${sample.count}; need at least ${minimumNumbers(challenge.expected_count)}.`);
    }
    sample.state = truncated ? "truncated" : "complete";
  } catch (error) {
    sample.state = signal.aborted ? "cancelled" : "failed";
    sample.error = signal.aborted ? "Cancelled." : timedOut ? `Timed out after ${options.timeoutMs / 1000}s waiting for ${config.stream ? "the first SSE byte" : "the JSON response"}.` : errorMessage(error, config.apiKey);
  } finally {
    clearTimeout(timer);
    controller.abort();
    if (reader) {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
    sample.finishedAt = Date.now();
    sample.throughput = meter?.result(usage);
    report();
  }
  return { ...sample };
}
// shared/rerank-wasm.ts
var rerank_wasm_default = "AGFzbQEAAAABlwEXYAF/AX9gAn9/AGADf39/AX9gAn9/AX9gA39/fwBgAX8AYAJ/fwF8YAN/f38BfGAEf39/fwBgBX9/f39/AGAGf39/f39/AGAFf39/f38Bf2ACf38BfmADf39/AX5gAAF/YAAAYAR/f39/AX9gBn9/f39/fwF/YAV/fn5+fgBgAXwBfGAEf35+fwBgA35/fgF+YAJ8fAF8A7wBugEBBAEBAQEBBAEBAQEBAQEBAQEBBQYHBgYGBgMBCAABAQEBAQEBAQEBAQEBAQEBAQEBBAkJCQkKBQUFBQoAAwMFBAQICAUDAwQECwsEBAwEDQIAAA4OAA4ODwIFBAkEBQgEAwQQAw8DCQEFBQUFBQUKCQEBAwMADwQFEAEBBQMBAQEABQMFAQEDAQEBAwMCAQEBAgQBCAEBDwQDEAQIBAAIEQMLAgIDBQMFAwQFBQ8CEhISExMUEhQVFhYEBQFwARkZBQMBABEGCQF/AUGAgMAACwdlBwZtZW1vcnkCAAZhZGp1c3QAUwlhZGp1c3RfdjIAVAhhbGxvY2F0ZQBVEXByZXBhcmVfcmVmZXJlbmNlAFYQcmVmZXJlbmNlX2J1ZmZlcgBXEXJlc3RvcmVfcmVmZXJlbmNlAFgJMAEAQQELGB1RUnGDAWmNAYwBkQGLAYoBiAGJAWqHAY8BjgGQAYYBhQGlAacBqQGZAQrm7Aq6Ac4CAQp/IAEoAggiAkEMbCEDQQAhBAJAIAJBqtWq1QBLDQACQAJAIAMNAEEEIQUMAQsgASgCBCEBEOWAgIAAQQQhBCADQQQQ4YCAgAAiBUUNASACRQ0AQQAhBCACIQYDQCADIARGDQFBACEHAkACQAJAIAFBCGooAgAiCEH/////AUsNACAIQQN0IglB+P///wdLDQAgAUEEaigCACEKAkAgCQ0AQQghC0EAIQcMAwsQ5YCAgABBCCEHIAlBCBDhgICAACILDQEgCSELCyAHIAsQlYGAgAAACyAIIQcLAkAgCEUNACAJRQ0AIAsgCiAJ/AoAAAsgAUEMaiEBIAUgBGoiCSAHNgIAIAlBCGogCDYCACAJQQRqIAs2AgAgBEEMaiEEIAZBf2oiBg0ACwsgACACNgIIIAAgBTYCBCAAIAI2AgAPCyAEIAMQlYGAgAAAC7QEAQl/IAJBDGwhA0EAIQQCQAJAAkAgAkGq1arVAEsNAAJAAkAgAw0AQQAhBUEEIQYMAQsQ5YCAgABBBCEEIANBBBDhgICAACIGRQ0BIAIhBQsCQCACQQJJDQACQCABKAIIIgcNACACQX9qIghBA3EhBCAGIQMCQCACQX5qQQNJDQAgCEF8cSEIIAYhAwNAIANCgICAgIABNwIAIANBKGpCCDcCACADQSBqQgA3AgAgA0EYakKAgICAgAE3AgAgA0EQakIINwIAIANBCGpCADcCACADQTBqIQMgCEF8aiIIDQALIARFDQQLA0AgA0KAgICAgAE3AgAgA0EIakEANgIAIANBDGohAyAEQX9qIgQNAAwECwsgB0EDdCEEQQAhCQJAIAdB/////wFLDQAgBEH4////B0sNACABKAIEIQoQ5YCAgABBCCEJIARBCBDhgICAACIIRQ0AIAJBf2ohCyAGIQMDQAJAIARFDQAgCCAKIAT8CgAACyADQQhqIAc2AgAgA0EEaiAINgIAIAMgBzYCAAJAIAtBf2oiC0UNACADQQxqIQMQ5YCAgABBCCEJIARBCBDhgICAACIIRQ0CDAELCyADQQxqIQMMAwsgCSAEEJWBgIAAAAsgBiEDIAINASABKAIAIgNFDQIgASgCBCADQQN0QQgQ4oCAgAAMAgsgBCADEJWBgIAAAAsgAyABKAIINgIIIAMgASkCADcCAAsgACACNgIIIAAgBjYCBCAAIAU2AgAL0gIBC39BACECQQAgASgCECIDIAEoAgwiBGsiBSAFIANLGyIGQQN0IQUCQAJAAkAgBkH/////AUsNACAFQfj///8HSw0AQQAhBwJAAkAgBQ0AQQghCEEAIQYMAQsQ5YCAgABBCCECIAVBCBDhgICAACIIRQ0BCwJAIAQgA08NACABKAIIIQkgBCADayEKIAEoAgRBCGohCyAEQQN0IQUgASgCACEDQQAhByAIIQEDQCAEIAdqIgIgAygCCCIMTw0DIAJBAWogCU8NBCABIAMoAgQgBWorAwAgCyAFaisDAEQAAAAAAADgv6CZojkDACAFQQhqIQUgAUEIaiEBIAogB0EBaiIHag0ACwsgACAHNgIIIAAgCDYCBCAAIAY2AgAPCyACIAUQlYGAgAAACyACIAxBwJPAgAAQnYGAgAAACyACQQFqIAlB0JPAgAAQnYGAgAAAC8cCAQt/QQAhAkEAIAEoAhAiAyABKAIMIgRrIgUgBSADSxsiBkEDdCEFAkACQAJAIAZB/////wFLDQAgBUH4////B0sNAEEAIQcCQAJAIAUNAEEIIQhBACEGDAELEOWAgIAAQQghAiAFQQgQ4YCAgAAiCEUNAQsCQCAEIANPDQAgASgCCCEJIAQgA2shCiABKAIEQQhqIQsgBEEDdCEFIAEoAgAhA0EAIQcgCCEBA0AgBCAHaiICIAMoAggiDE8NAyACQQFqIAlPDQQgASADKAIEIAVqKwMAIAsgBWorAwCiOQMAIAVBCGohBSABQQhqIQEgCiAHQQFqIgdqDQALCyAAIAc2AgggACAINgIEIAAgBjYCAA8LIAIgBRCVgYCAAAALIAIgDEGAlMCAABCdgYCAAAALIAJBAWogCUGQlMCAABCdgYCAAAALnAIBCX9BACECQQAgASgCCCIDIAEoAgQiBGsiBSAFIANLGyIGQQN0IQcCQAJAIAZB/////wFLDQAgB0H4////B0sNAEEAIQgCQAJAIAcNAEEIIQlBACEGDAELEOWAgIAAQQghAiAHQQgQ4YCAgAAiCUUNAQsCQCADIARNDQAgBEEBaiEKIARBA3QhByABKAIAIQNBACEIIAkhAQNAIAogCGogAygCCCICTw0DIAEgAygCBCAHaiICQQhqKwMAIAIrAwCgmTkDACAHQQhqIQcgAUEIaiEBIAUgCEEBaiIIRw0ACwsgACAINgIIIAAgCTYCBCAAIAY2AgAPCyACIAcQlYGAgAAACyAEIAhqQQFqIAJB8JXAgAAQnYGAgAAAC60DAwR/AXwEfyOAgICAAEGAAWsiAiSAgICAAAJAAkACQAJAIAEoAgAiAyABKAIEIgRGDQAgA0EDdCABakEIaiEFA0AgBSsDACIGRAAAAAAAAAAAZA0CIAVBCGohBSAEIANBAWoiA0cNAAsLIABBADYCCCAAQoCAgICAATcCAAwBCyABIANBAWo2AgAQ5YCAgABBIEEIEOGAgIAAIgdFDQEgByAGOQMAIAJBATYCDCACIAc2AgggAkEENgIEIAJBEGogAUHwAPwKAAACQCACKAIQIgEgAigCFCIERg0AIARBf2ohCCACQRBqQQhqIQlBASEKA0AgCSABQQN0aiEFIAEhAwJAA0AgBSsDACIGRAAAAAAAAAAAZA0BIAVBCGohBSAEIANBAWoiA0cNAAwDCwsCQCAKIAIoAgRHDQAgAkEEaiAKQQFBCEEIELWAgIAAIAIoAgghBwsgA0EBaiEBIAcgCkEDdGogBjkDACACIApBAWoiCjYCDCAIIANHDQALCyAAIAIoAgw2AgggACACKQIENwIACyACQYABaiSAgICAAA8LQQhBIBCVgYCAAAALzwYGBH8BfAJ/AX4FfwJ8I4CAgIAAQRBrIgIkgICAgAAgASgCMCEDIAEoAhAhBCABKAI0IQUCQAJAAkACQCABKQMAQgFSDQACQCAERQ0AIAErAwghBgwCCyABQgA3AwALAkACQAJAIAMNAEEAIQcMAQsCQCADIAVHDQAgAyEHDAELIAEgA0EEaiIHNgIwAkAgAygCACIERQ0AIAchAwwCCwJAA0AgByAFRg0BIAEgB0EEaiIDNgIwIAcoAgAhBCADIQcgBA0DDAALC0EAIQQgAUEANgIQIAFCADcDAAsCQCABKQMYQgFSDQAgASgCKCIDRQ0AIAEgA0F/aiIINgIoIAErAyAhBkIAIQlBASEKIAchAyAIIQcMAwsgAEEANgIIIABCgICAgIABNwIADAMLIAFCATcDACABRAAAAAAAAPA/IAS4oyIGOQMICyABIARBf2oiBDYCEEF/IAQgASgCKCIIaiIHIAcgBEkbIAQgASkDGKciCkEBcRshB0IBIQkLIAdBAWoiB0F/IAcbIgdBBCAHQQRLGyILQQN0IQxBACENAkAgB0H/////AUsNACAMQfj///8HSw0AEOWAgIAAQQghDSAMQQgQ4YCAgAAiDkUNACAOIAY5AwAgAkEBNgIMIAIgDjYCCCACIAs2AgQgASsDICEPIAErAwghEEEBIQcDQAJAAkACQCAJQgFSDQAgBEUNACADIQEMAQsCQAJAAkAgAw0AQQAhAQwBCwJAIAMgBUcNACADIQEMAQsgA0EEaiEBIAMoAgAiBA0BAkADQCABIAVGDQEgASgCACEEIAFBBGohASAEDQMMAAsLQQAhBAsCQCAKIAhBAEdxQQFHDQAgCEF/aiEIQgAhCSAPIQYMAwsgACACKAIMNgIIIAAgAikCBDcCAAwFC0QAAAAAAADwPyAEuKMhEAsgBEF/aiEEQgEhCSAQIQYLAkAgByACKAIERw0AIAJBBGogB0F/IAQgCEEAIApBAXEbIgNqIg4gDiAESRsgAyAJpxtBAWoiA0F/IAMbQQhBCBC1gICAACACKAIIIQ4LIA4gB0EDdGogBjkDACACIAdBAWoiBzYCDCABIQMMAAsLIA0gDBCVgYCAAAALIAJBEGokgICAgAALtwMBDH8gAiABayIDQQxuIQRBACEFAkACQCADQfz///8HSw0AAkACQCACIAFHDQBBACEEQQQhBgwBCxDlgICAAEEEIQUgA0EEEOGAgIAAIgZFDQFBACEHA0BBBCEIAkAgASAHQQxsIglqIgNBCGooAgAiCkUNACADQQRqKAIAIQsQ5YCAgAAgCkECdCIDQQQQ4YCAgAAiCEUNBCAKQQNxIQVBACEMAkAgCkEESQ0AIAtBLGohAyAKQXxxIQ1BACEOQQAhDANAIAggDmoiAiADQVxqKAIANgIAIAJBBGogA0FoaigCADYCACACQQhqIANBdGooAgA2AgAgAkEMaiADKAIANgIAIA5BEGohDiADQTBqIQMgDSAMQQRqIgxHDQALIAVFDQELIAggDEECdGohAyALIAxBDGxqQQhqIQIDQCADIAIoAgA2AgAgAkEMaiECIANBBGohAyAFQX9qIgUNAAsLIAYgCWoiAyAKNgIIIAMgCDYCBCADIAo2AgAgB0EBaiIHIARHDQALCyAAIAQ2AgggACAGNgIEIAAgBDYCAA8LIAUgAxCVgYCAAAALQQQgAxCVgYCAAAALxAIBC39BACECQQAgASgCDCIDIAEoAggiBGsiBSAFIANLGyIGQQN0IQcCQAJAAkAgBkH/////AUsNACAHQfj///8HSw0AQQAhBQJAAkAgBw0AQQghCEEAIQYMAQsQ5YCAgABBCCECIAdBCBDhgICAACIIRQ0BCwJAIAQgA08NACABKAIEIQkgBCADayEKIARBA3QhByABKAIAIQNBACEFIAghAQNAIAQgBWoiCyAJKAIAaiIMIAMoAggiAk8NAyALIAJPDQQgASADKAIEIgIgDEEDdGorAwAgAiAHaisDAKE5AwAgB0EIaiEHIAFBCGohASAKIAVBAWoiBWoNAAsLIAAgBTYCCCAAIAg2AgQgACAGNgIADwsgAiAHEJWBgIAAAAsgDCACQZCPwIAAEJ2BgIAAAAsgCyACQaCPwIAAEJ2BgIAAAAvEAgELf0EAIQJBACABKAIMIgMgASgCCCIEayIFIAUgA0sbIgZBA3QhBwJAAkACQCAGQf////8BSw0AIAdB+P///wdLDQBBACEFAkACQCAHDQBBCCEIQQAhBgwBCxDlgICAAEEIIQIgB0EIEOGAgIAAIghFDQELAkAgBCADTw0AIAEoAgQhCSAEIANrIQogBEEDdCEHIAEoAgAhA0EAIQUgCCEBA0AgBCAFaiILIAkoAgBqIgwgAygCCCICTw0DIAsgAk8NBCABIAMoAgQiAiAMQQN0aisDACACIAdqKwMAojkDACAHQQhqIQcgAUEIaiEBIAogBUEBaiIFag0ACwsgACAFNgIIIAAgCDYCBCAAIAY2AgAPCyACIAcQlYGAgAAACyAMIAJBsI/AgAAQnYGAgAAACyALIAJBwI/AgAAQnYGAgAAAC5sCAQl/QQAhAkEAIAEoAggiAyABKAIEIgRrIgUgBSADSxsiBkEDdCEHAkACQCAGQf////8BSw0AIAdB+P///wdLDQBBACEIAkACQCAHDQBBCCEJQQAhBgwBCxDlgICAAEEIIQIgB0EIEOGAgIAAIglFDQELAkAgAyAETQ0AIARBAWohCiAEQQN0IQcgASgCACEDQQAhCCAJIQEDQCAKIAhqIAMoAggiAk8NAyABIAMoAgQgB2oiAkEIaisDACACKwMAoTkDACAHQQhqIQcgAUEIaiEBIAUgCEEBaiIIRw0ACwsgACAINgIIIAAgCTYCBCAAIAY2AgAPCyACIAcQlYGAgAAACyAEIAhqQQFqIAJB0I/AgAAQnYGAgAAAC5wCAQl/QQAhAkEAIAEoAggiAyABKAIEIgRrIgUgBSADSxsiBkEDdCEHAkACQCAGQf////8BSw0AIAdB+P///wdLDQBBACEIAkACQCAHDQBBCCEJQQAhBgwBCxDlgICAAEEIIQIgB0EIEOGAgIAAIglFDQELAkAgAyAETQ0AIARBAWohCiAEQQN0IQcgASgCACEDQQAhCCAJIQEDQCAKIAhqIAMoAggiAk8NAyABIAMoAgQgB2oiAkEIaisDACACKwMAoZk5AwAgB0EIaiEHIAFBCGohASAFIAhBAWoiCEcNAAsLIAAgCDYCCCAAIAk2AgQgACAGNgIADwsgAiAHEJWBgIAAAAsgBCAIakEBaiACQeCPwIAAEJ2BgIAAAAvqAgMLfwF8An9BACECQQAgASgCDCIDIAEoAggiBGsiBSAFIANLGyIGQQN0IQUCQAJAIAZB/////wFLDQAgBUH4////B0sNAEEAIQcCQAJAIAUNAEEIIQhBACEGDAELEOWAgIAAQQghAiAFQQgQ4YCAgAAiCEUNAQsCQCAEIANPDQAgASgCACEJIARBA3QhCiABKAIEIQtBACEHA0ACQAJAIAkoAgAiDA0ARAAAAAAAAAAAIQ0MAQsgDEEDdCEOIAsoAgghD0QAAAAAAAAAACENIAohBSAEIQEgDCECA0AgASAPTw0FIAEgDGohASANIAsoAgQgBWorAwCgIQ0gBSAOaiEFIAJBf2oiAg0ACwsgCCAHQQN0aiANOQMAIApBCGohCiAHQQFqIQcgBEEBaiIEIANHDQALCyAAIAc2AgggACAINgIEIAAgBjYCAA8LIAIgBRCVgYCAAAALIAEgD0Hwj8CAABCdgYCAAAALzgIBDH9BACECQQAgASgCECIDIAEoAgwiBGsiBSAFIANLGyIGQQN0IQcCQAJAAkAgBkH/////AUsNACAHQfj///8HSw0AQQAhBQJAAkAgBw0AQQghCEEAIQYMAQsQ5YCAgABBCCECIAdBCBDhgICAACIIRQ0BCwJAIAQgA08NACABKAIIIQkgBCADayEKIAEoAgAiCyAEQQN0aiEHIAQgASgCBCICIAQgAiAESxsiDGshDUEAIQUgCCEBA0AgDSAFakUNAyAEIAVqIAkoAgBqIgMgAk8NBCABIAcrAwAgCyADQQN0aisDAKGZOQMAIAdBCGohByABQQhqIQEgCiAFQQFqIgVqDQALCyAAIAU2AgggACAINgIEIAAgBjYCAA8LIAIgBxCVgYCAAAALIAwgAkHgksCAABCdgYCAAAALIAMgAkHwksCAABCdgYCAAAALxAIBCn9BACECQQAgASgCDCIDIAEoAggiBGsiBSAFIANLGyIGQQN0IQcCQAJAAkAgBkH/////AUsNACAHQfj///8HSw0AQQAhBQJAAkAgBw0AQQghCEEAIQYMAQsQ5YCAgABBCCECIAdBCBDhgICAACIIRQ0BCwJAIAQgA08NACABKAIEIQkgBCADayEKIARBA3QhByABKAIAIQNBACEFIAghAQNAIAQgBWoiCyADKAIIIgJPDQMgCyAJKAIAaiILIAJPDQQgASADKAIEIgIgB2orAwAgAiALQQN0aisDAKI5AwAgB0EIaiEHIAFBCGohASAKIAVBAWoiBWoNAAsLIAAgBTYCCCAAIAg2AgQgACAGNgIADwsgAiAHEJWBgIAAAAsgCyACQcCXwIAAEJ2BgIAAAAsgCyACQdCXwIAAEJ2BgIAAAAvYAgILfwF8QQAhAkEAIAEoAhAiAyABKAIMIgRrIgUgBSADSxsiBkEDdCEHAkACQAJAIAZB/////wFLDQAgB0H4////B0sNAEEAIQUCQAJAIAcNAEEIIQhBACEGDAELEOWAgIAAQQghAiAHQQgQ4YCAgAAiCEUNAQsCQCAEIANPDQAgASgCCCEJIAEoAgQhCiAEIANrIQsgBEEDdCEHIAEoAgAhA0EAIQUgCCEBA0AgBCAFaiIMIAMoAggiAk8NAyAMIAkoAgBqIgwgAk8NBCABIAMoAgQiAiAHaisDACAKKwMAIg2hIAIgDEEDdGorAwAgDaGiOQMAIAdBCGohByABQQhqIQEgCyAFQQFqIgVqDQALCyAAIAU2AgggACAINgIEIAAgBjYCAA8LIAIgBxCVgYCAAAALIAwgAkHgl8CAABCdgYCAAAALIAwgAkHwl8CAABCdgYCAAAALrQQCCn8BfCOAgICAAEEQayICJICAgIAAIAEoAgghA0EAIQRBACEFAkACQAJAAkACQAJAIAEoAgQiBkUNACADRQ0BIAYgA24gBiADcEEAR2ohBQsgBUEDdCEHIAVB/////wFLDQEgB0H4////B0sNAQJAAkAgBw0AQQghCEEAIQUMAQsQ5YCAgABBCCEEIAdBCBDhgICAACIIRQ0CCyACQQA2AgwgAiAINgIIIAIgBTYCBCAGRQ0DIANFDQJBACEJAkAgBiADbiIHIAYgByADbGtBAEdqIgcgBU0NACACQQRqQQAgB0EIQQgQtYCAgAAgAigCDCEJIAIoAgghCAsgASgCACEKA0AgAyAGIAMgBkkbIgtBA3EhAQJAAkACQCALQQRPDQBEAAAAAAAAAAAhDEEAIQcMAQsgC0F8cSEERAAAAAAAAAAAIQxBACEHIAohBQNAIAwgBSsDAKAgBUEIaisDAKAgBUEQaisDAKAgBUEYaisDAKAhDCAFQSBqIQUgBCAHQQRqIgdHDQALIAFFDQELIAogB0EDdGohBQNAIAwgBSsDAKAhDCAFQQhqIQUgAUF/aiIBDQALCyAIIAlBA3RqIAw5AwAgCUEBaiEJIAogC0EDdGohCiAGIAtrIgYNAAwFCwtBvInAgAAQq4GAgAAACyAEIAcQlYGAgAAAC0G8icCAABCrgYCAAAALQQAhCQsgACACKQIENwIAIAAgCTYCCCACQRBqJICAgIAAC8QEBAh/AXwBfwN8QQAhAkEAIAEoAgQiAyABKAIIIgRrQQFqIgUgAyAESRsiBkEDdCEHAkAgBkH/////AUsNACAHQfj///8HSw0AQQAhCAJAAkAgBw0AQQghCUEAIQYMAQsQ5YCAgABBCCECIAdBCBDhgICAACIJRQ0BCwJAIAQgA0sNACAEQQNxIQggBEF8cSEHIAEoAgAhAyAEuCEKQQAhAiAEQQRJIQsDQEQAAAAAAAAAgCEMQQAhAQJAAkAgCw0ARAAAAAAAAACAIQxBACEBIAMhBANAIAwgBCsDAKAgBEEIaisDAKAgBEEQaisDAKAgBEEYaisDAKAhDCAEQSBqIQQgByABQQRqIgFHDQALIAhFDQELIAMgAUEDdGohBCAIIQEDQCAMIAQrAwCgIQwgBEEIaiEEIAFBf2oiAQ0ACwsgDCAKoyEMRAAAAAAAAACAIQ1BACEBAkACQCALDQAgAyEEA0AgDSAEKwMAIAyhIg4gDqKgIARBCGorAwAgDKEiDSANoqAgBEEQaisDACAMoSINIA2ioCAEQRhqKwMAIAyhIg0gDaKgIQ0gBEEgaiEEIAcgAUEEaiIBRw0ACyAIRQ0BCyADIAFBA3RqIQQgCCEBA0AgDSAEKwMAIAyhIg4gDqKgIQ0gBEEIaiEEIAFBf2oiAQ0ACwsgCSACQQN0aiANIAqjnzkDACADQQhqIQMgAkEBaiICIAVHDQALIAUhCAsgACAINgIIIAAgCTYCBCAAIAY2AgAPCyACIAcQlYGAgAAAC+wCAQl/QQAhAkEAIAEoAgQiAyABKAIIIgRrQQFqIgUgAyAESRsiBkECdCEHAkACQCAGQf////8DSw0AIAdB/P///wdLDQBBACEIAkACQCAHDQBBBCEJQQAhBgwBCxDlgICAAEEEIQIgB0EEEOGAgIAAIglFDQELAkAgBCADSw0AIARBAkkNAiABKAIAIgIoAgAhAUEAIQgCQAJAIAMgBEYNACAFQQFxIQogBUF+cSEDQQAhCCAJIQQDQCAEIAJBBGooAgAiByABayABIAdrIAcgAUsbNgIAIARBBGogAkEIaiICKAIAIgEgB2sgByABayABIAdLGzYCACAEQQhqIQQgAyAIQQJqIghHDQALIApFDQELIAkgCEECdGogAigCBCIHIAFrIAEgB2sgByABSxs2AgALIAUhCAsgACAINgIIIAAgCTYCBCAAIAY2AgAPCyACIAcQlYGAgAAAC0EBQQFB0JLAgAAQnYGAgAAAC04BAn8CQCAAKAIIIgFFDQAgACgCBCEAA0AgACgCACICIAIoAgBBf2oiAjYCAAJAIAINACAAELqAgIAACyAAQQRqIQAgAUF/aiIBDQALCwviAQEHfwJAAkACQAJAAkAgAA0AQQAhAgwBCwJAIAEoAgQiAw4CAgQACyABKAIIKAIAIgRFDQIgASgCACIFKAIEIgYgBSgCAGogBHBFIQIgAEEBRg0AIANBfmohASAFQQhqIQUgAEF/aiEHA0AgAUUNBCABQX9qIQEgAiAFKAIAIgggBmogBHBFaiECIAVBBGohBSAIIQYgB0F/aiIHDQALCyACuCAAQQEgAEEBSxu4ow8LQQBBAEGAi8CAABCdgYCAAAALQaCLwIAAEKyBgIAAAAsgAyADQZCLwIAAEJ2BgIAAAAvbAgEHfwJAAkACQAJAAkAgAA0AQQAhAwwBCwJAIAEoAggiBA4CAgMACyACKAIAIgVFDQMgASgCBCIGKAIAIgIgBigCBCIBayABIAJrIAIgAUsbIAVwRSEDIABBAUYNACAEQX5qIABBfmoiAk0NAkEBIQQCQCACRQ0AIABBf2oiAkEBcSEHIAZBCGohBCACQX5xIQhBACEJA0AgAyABIAQoAgAiAmsgAiABayABIAJLGyAFcEVqIAIgBEEEaigCACIBayABIAJrIAIgAUsbIAVwRWohAyAEQQhqIQQgCCAJQQJqIglHDQALIAdFDQEgCUEBaiEECyADIAEgBiAEQQJ0aigCBCICayACIAFrIAEgAksbIAVwRWohAwsgA7ggAEEBIABBAUsbuKMPC0EAQQBBwIvAgAAQnYGAgAAACyAEIARB0IvAgAAQnYGAgAAAC0Hgi8CAABCsgYCAAAALkwIBCX8CQAJAAkACQAJAIAANAEEAIQIMAQsgASgCBCIDRQ0BIAEoAggoAgAiBEUNAiABKAIMKAIAIgUgA08NAyABKAIAIgEoAgAgBG4gASAFQQJ0IgZqKAIAIARuRiECIABBAUYNACAAQX9qIQcgAUEEaiEIIANBf2oiCSAFayEKQQAhAQNAIAkgAUYNAgJAIAogAUcNACAFIAFqQQFqIQUMBQsgAiAIKAIAIARuIAggBmooAgAgBG5GaiECIAhBBGohCCAHIAFBAWoiAUcNAAsLIAK4IABBASAAQQFLG7ijDwsgAyADQfCLwIAAEJ2BgIAAAAtB8IvAgAAQq4GAgAAACyAFIANBgIzAgAAQnYGAgAAAC5MCAQl/AkACQAJAAkACQCAADQBBACECDAELIAEoAgQiA0UNASABKAIIKAIAIgRFDQIgASgCDCgCACIFIANPDQMgASgCACIBKAIAIARwIAEgBUECdCIGaigCACAEcEYhAiAAQQFGDQAgAEF/aiEHIAFBBGohCCADQX9qIgkgBWshCkEAIQEDQCAJIAFGDQICQCAKIAFHDQAgBSABakEBaiEFDAULIAIgCCgCACAEcCAIIAZqKAIAIARwRmohAiAIQQRqIQggByABQQFqIgFHDQALCyACuCAAQQEgAEEBSxu4ow8LIAMgA0GQjMCAABCdgYCAAAALQZCMwIAAEKyBgIAAAAsgBSADQaCMwIAAEJ2BgIAAAAuFAgEHfwJAAkACQAJAIAANAEEAIQIMAQsgASgCBCIDQQNJDQEgASgCCCIEKAIIIgVFDQIgASgCACIBKwMQIAErAwChmSAEKAIEIgYrAwCZYyECIABBAUYNACAAQX9qIQcgA0F9aiEEIAVBf2ohCCAGQQhqIQYgAUEYaiEBA0AgBEUNAiAIRQ0DIARBf2ohBCAIQX9qIQggAiABKwMAIAFBcGorAwChmSAGKwMAmWNqIQIgBkEIaiEGIAFBCGohASAHQX9qIgcNAAsLIAK4IABBASAAQQFLG7ijDwsgA0ECIANBAksbIANB0IzAgAAQnYGAgAAACyAFIAVB4IzAgAAQnYGAgAAAC5MCAgh/AXwCQAJAAkACQAJAIAANAEEAIQIMAQsgASgCBCEDIAEoAgghBCABKAIAIgUoAgAiBigCCCEHQQAhAkEAIQhBACEBA0AgByABRg0CQQAhCQJAIAYoAgQgCGorAwAiCiAFKAIEKwMAZkUNACAKIAUoAggrAwBjRQ0AIAFBAmogBE8NBCABIARPDQUgAyAIaiIJQRBqKwMAIAkrAwChmUQAAAAAAAA0QGUhCQsgCEEIaiEIIAkgAmohAiAAIAFBAWoiAUcNAAsLIAK4IABBASAAQQFLG7ijDwsgByAHQbCNwIAAEJ2BgIAAAAsgAUECaiAEQdCNwIAAEJ2BgIAAAAsgASAEQeCNwIAAEJ2BgIAAAAv4BAEPfyOAgICAAEEwayICJICAgIAAQQAhAwJAIAAoAgQiBEUNACAEQX9qIgUgACgCACIGKAIAIgdJDQAgB0HQAEkNACAFIAdrIQggBkEEaiIJIAdBAnQiCmohC0EAIQMCQANAIAogA0YNASAGIANqIQwgA0EEaiEDIAxBBGooAgBBnH1qQZ19Tw0AC0EAIQMMAQsgACAINgIEIAAgCzYCAEEAIQMgBSAHRg0AIAhBf2oiDSALKAIAIghJDQAgCEHQAEkNACANIAhrIQ4gC0EEaiILIAhBAnQiDGohDyALIQoCQANAIAxFDQEgDEF8aiEMIAooAgAhBSAKQQRqIQogBUGcfWpBnX1PDQAMAgsLIAAgDjYCBCAAIA82AgAgDSAIRg0AIA5Bf2oiDCAPKAIAIg1JDQAgDUHQAEkNACAMIA1rIQ4gD0EEaiIPIA1BAnQiDGohECAPIQoCQANAIAxFDQEgDEF8aiEMIAooAgAhBSAKQQRqIQogBUGcfWpBnX1PDQAMAgsLIAAgDjYCBCAAIBA2AgAgAiANNgIgIAIgDzYCHCACIAg2AhggAiALNgIUIAIgBzYCECACIAk2AgwCQAJAAkAgAQ0AIAJBJGogAkEMahCbgICAABDlgICAAEEUQQQQ4YCAgAAiA0UNASADQoGAgIAQNwIAIAMgAikCJDcCCCADIAIoAiw2AhAMAwsgBCAOayEDIAQgDkkNASACIAM2AiggAiAGNgIkIAIgAkEMajYCLEHMicCAACACQSRqEL6AgIAAIQMMAgtBBEEUEJaBgIAAAAtBACADIARBgI7AgAAQnIGAgAAACyACQTBqJICAgIAAIAML1BUDF38BfgF/I4CAgIAAQYABayICJICAgIAAQQAhAyACQQA2AhQgAkKAgICAwAA3AgwQ5YCAgAACQAJAQfABQQQQ4YCAgAAiBEUNACACQSxqIAJBDGoQgICAgAAgBCACKAI0NgIIIAQgAikCLDcCACACQSxqIAJBDGoQgICAgAAgBCACKAI0NgIUIAQgAikCLDcCDCACQSxqIAJBDGoQgICAgAAgBCACKAI0NgIgIAQgAikCLDcCGCACQSxqIAJBDGoQgICAgAAgBCACKAI0NgIsIAQgAikCLDcCJCACQSxqIAJBDGoQgICAgAAgBCACKAI0NgI4IAQgAikCLDcCMCACQSxqIAJBDGoQgICAgAAgBCACKAI0NgJEIAQgAikCLDcCPCACQSxqIAJBDGoQgICAgAAgBCACKAI0NgJQIAQgAikCLDcCSCACQSxqIAJBDGoQgICAgAAgBCACKAI0NgJcIAQgAikCLDcCVCACQSxqIAJBDGoQgICAgAAgBCACKAI0NgJoIAQgAikCLDcCYCACQSxqIAJBDGoQgICAgAAgBCACKAI0NgJ0IAQgAikCLDcCbCACQSxqIAJBDGoQgICAgAAgBCACKAI0NgKAASAEIAIpAiw3AnggAkEsaiACQQxqEICAgIAAIAQgAigCNDYCjAEgBCACKQIsNwKEASACQSxqIAJBDGoQgICAgAAgBCACKAI0NgKYASAEIAIpAiw3ApABIAJBLGogAkEMahCAgICAACAEIAIoAjQ2AqQBIAQgAikCLDcCnAEgAkEsaiACQQxqEICAgIAAIAQgAigCNDYCsAEgBCACKQIsNwKoASACQSxqIAJBDGoQgICAgAAgBCACKAI0NgK8ASAEIAIpAiw3ArQBIAJBLGogAkEMahCAgICAACAEIAIoAjQ2AsgBIAQgAikCLDcCwAEgAkEsaiACQQxqEICAgIAAIAQgAigCNDYC1AEgBCACKQIsNwLMASACQSxqIAJBDGoQgICAgAAgBCACKAI0NgLgASAEIAIpAiw3AtgBIAQgAigCFDYC7AEgBCACKQIMNwLkASAAQRQ2AgggACAENgIEIABBFDYCACACQQA2AgggAkKAgICAwAA3AgAgAkKAgICAMDcCDCACIAEpAgA3AhQgAiABKQIINwIcIAIgASkCEDcCJCAEQeQBaiEFIARB2AFqIQYgBEHMAWohByAEQfABaiEIIAJBLGpBFGohCSACQSxqQRBqIQogAkEMakEIaiELA0BBACEMAkACQAJAAkAgCyADQQN0aiINKAIEIg5BA3QiAEH4////B0sNACANKAIAIQ8CQAJAIAANAEEIIRBBACERDAELEOWAgIAAQQghDCAAQQgQ4YCAgAAiEEUNASAOIRELAkAgDkUNACAOQQNxIQ1BACESAkAgDkEESQ0AIA5BfHEhE0EAIRIgECEAIA8hDANAIAAgDCgCALg5AwAgAEEIaiAMQQRqKAIAuDkDACAAQRBqIAxBCGooAgC4OQMAIABBGGogDEEMaigCALg5AwAgAEEgaiEAIAxBEGohDCATIBJBBGoiEkcNAAsgDUUNAQsgDyASQQJ0aiEAIBAgEkEDdGohDANAIAwgACgCALg5AwAgAEEEaiEAIAxBCGohDCANQX9qIg0NAAsLIAJBLGogECAOEN2AgIAAAkAgAigCCCIAIAIoAgBHDQAgAhC4gICAAAsgA0EBaiEDIAIoAgQgAEEMbGoiDCACKAI0NgIIIAwgAikCLDcCACACIABBAWo2AgggAkEsaiAPIA4gECAOELKAgIAAIAIoAjAiFEEQaiESIAIoAjRBDGwiAEF0aiETIBQgAGohFSACKAIsIRYgFCENIAQhDAJAA0AgEyEXIBIhACANIBVGDQEgDUEMaiEYAkAgDSgCACISQX9GDQAgDSkCBCEZAkAgDCgCCCINIAwoAgBHDQAgDBC4gICAAAsgDCgCBCANQQxsaiITIBk3AgQgEyASNgIAIAwgDUEBajYCCCAAQQxqIRIgF0F0aiETIBghDSAMQQxqIhohDCAaIAhHDQELCyAYIBVGDQAgF0EMbiEMA0ACQCAAQXxqKAIAIg1FDQAgACgCACANQQN0QQgQ4oCAgAALIABBDGohACAMQX9qIgwNAAsLAkAgFkUNACAUIBZBDGxBBBDigICAAAsgCiAPIA4QsYCAgAAgAkIANwJgIAJCgICAgDA3AjQgAiAINgIwIAIgBzYCLAJAIAIoAjwiDEF/Rw0AQQEhAEECIQwMAwsgAikCQCEZIAQoAtQBIgAgBCgCzAFHDQEgBxC4gICAAAwBCyAMIAAQlYGAgAAACyAEKALQASAAQQxsaiINIBk3AgQgDSAMNgIAQQEhDCAEIABBAWo2AtQBAkAgAigCSCINQX9HDQBBAiEADAELIAIpAkwhGQJAIAQoAuABIgAgBCgC2AFHDQAgBhC4gICAAAsgBCgC3AEgAEEMbGoiDCAZNwIEIAwgDTYCACAEIABBAWo2AuABIAIoAlQiDEF/Rg0BIAIpAlghGQJAIAQoAuwBIgAgBCgC5AFHDQAgBRC4gICAAAsgBCgC6AEgAEEMbGoiDSAZNwIEIA0gDDYCACAEIABBAWo2AuwBDAELIAkgAEEMbGohAANAAkAgAEF8aigCACINRQ0AIAAoAgAgDUEDdEEIEOKAgIAACyAAQQxqIQAgDEF/aiIMDQALCwJAIBFFDQAgECARQQN0QQgQ4oCAgAALIANBA0YNAgwACwtBBEHwARCVgYCAAAALIAJBLGogASgCACINIAEoAgQiEiABKAIIIhMgASgCDCIXENyAgIAAIARBtAFqIQwCQCAEKAK8ASIAIAQoArQBRw0AIAwQuICAgAALIAQoArgBIABBDGxqIhggAigCNDYCCCAYIAIpAiw3AgAgBCAAQQFqNgK8ASACQSxqIA0gEiABKAIQIhggASgCFCIaENyAgIAAAkAgBCgCvAEiACAEKAK0AUcNACAMELiAgIAACyAEKAK4ASAAQQxsaiINIAIoAjQ2AgggDSACKQIsNwIAIAQgAEEBajYCvAEgAkEsaiATIBcgGCAaENyAgIAAAkAgBCgCvAEiACAEKAK0AUcNACAMELiAgIAACyAEKAK4ASAAQQxsaiIMIAIoAjQ2AgggDCACKQIsNwIAIAQgAEEBajYCvAECQCACKAIIRQ0AIAIgAigCBCgCCCIANgJ8IAJBADYCeCACIAI2AnRBCCEMAkACQCAARQ0AEOWAgIAAIABBA3QiDUEIEOGAgIAAIgxFDQELIAJBADYCFCACIAw2AhAgAiAANgIMIAJBADYCMCACIAJBFGo2AiwgAiAMNgI0IAJB9ABqIAJBLGoQn4CAgAAgAiACKQIMNwNoIAIgAigCFDYCcAJAIAQoAsgBIgAgBCgCwAFHDQAgBEHAAWoQuICAgAALIAQoAsQBIABBDGxqIgwgAigCcDYCCCAMIAIpA2g3AgAgBCAAQQFqNgLIAQJAIAIoAggiDEUNACACKAIEIQADQAJAIAAoAgAiBEUNACAAQQRqKAIAIARBA3RBCBDigICAAAsgAEEMaiEAIAxBf2oiDA0ACwsCQCACKAIAIgBFDQAgAigCBCAAQQxsQQQQ4oCAgAALIAJBgAFqJICAgIAADwtBCCANEJWBgIAAAAtBAEEAQZCOwIAAEJ2BgIAAAAulBQEFfyOAgICAAEEgayIEJICAgIAAAkACQCACDQAgAEF/NgIADAELAkAgASgCACIFQX5qQQNJDQAgAEF/NgIADAELIAQgAkF/ajYCBCAEIAFBBGo2AgBBACECIARBADYCECAEQoCAgIDAADcCCCAEQQA2AhwgBEKAgICAwAA3AhRBACEGAkADQCAEKAIEIgdFDQEgBCgCACIIKAIAIgFFDQEgASACakGACEsNASAEIAdBf2o2AgQgBCAIQQRqNgIAAkAgBCgCHCICIAQoAhRHDQAgBEEUahC3gICAAAsgBkEBaiEGIAQoAhggAkECdGogATYCACAEIAJBAWo2AhwDQCAEQQEQmoCAgAAiB0UNAgJAIAQoAhAiAiAEKAIIRw0AIARBCGoQt4CAgAALIAQoAgwgAkECdGogBzYCACAEIAJBAWoiAjYCECABQX9qIgENAAsgBiAFRw0ACyAEQQAQmoCAgAAiAUUNAAJAIAQoAhAiAiAEKAIIRw0AIARBCGoQt4CAgAALIAQoAgwgAkECdGogATYCACAEIAJBAWoiAjYCECAEKAIEDQAgACAEKAIMIAIgBCgCGCAEKAIcIAMQu4CAgAACQCAEKAIUIgJFDQAgBCgCGCACQQJ0QQQQ4oCAgAALIARBCGoQk4CAgAAgBCgCCCICRQ0BIAQoAgwgAkECdEEEEOKAgIAADAELIABBfzYCAAJAIAQoAhQiAkUNACAEKAIYIAJBAnRBBBDigICAAAsCQCAEKAIQIgFFDQAgBCgCDCECA0AgAigCACIHIAcoAgBBf2oiBzYCAAJAIAcNACACELqAgIAACyACQQRqIQIgAUF/aiIBDQALCyAEKAIIIgJFDQAgBCgCDCACQQJ0QQQQ4oCAgAALIARBIGokgICAgAALKAACQEEALQCoqsCAAEEBRg0AQYCqwIAAIAAQxYCAgAAaC0GAqsCAAAuYAgEKfyABKAIEIQIgASgCACEDAkACQAJAAkAgACgCACIEIAAoAgQiBUYNACAAKAIUIQYgACgCECEHIAAoAgwhCCABKAIIIAJBA3RqIQEgBSAEa0EDdiEJIAAoAgghAANAIAcoAgAiBUUNAiAAIAVuIgogCCgCCCILTw0DIAAgCiAFbGsiBSAGKAIIIgtPDQQgASAEKwMAIAgoAgQgCkEDdGorAwAgBigCBCAFQQN0aisDAKKhOQMAIARBCGohBCABQQhqIQEgAEEBaiEAIAJBAWohAiAJQX9qIgkNAAsLIAMgAjYCAA8LQYCQwIAAEKuBgIAAAAsgCiALQZCQwIAAEJ2BgIAAAAsgBSALQaCQwIAAEJ2BgIAAAAuLAwIIfwR8IAEoAgQhAiABKAIAIQMCQAJAAkACQAJAAkACQCAAKAIEIgQgACgCCCIFTw0AIARBA3QhBiABKAIIIAJBA3RqIQEgACgCACEHA0AgBygCCCIIRQ0CIAQgBygCBCIAKAIIIglPDQMgCEEBRg0EIAQgACgCFCIJTw0FIAhBAk0NBiAEIAAoAiAiCE8NByABIAAoAgQgBmorAwAiCiAKIAAoAhAgBmorAwAiC6AgACgCHCAGaisDACIMoEQAAAAAAAAIQKMiCqEiDSANoiALIAqhIgsgC6KgIAwgCqEiCiAKoqBEAAAAAAAACECjnzkDACAGQQhqIQYgAUEIaiEBIAJBAWohAiAFIARBAWoiBEcNAAsLIAMgAjYCAA8LQQBBAEGwjsCAABCdgYCAAAALIAQgCUHAjsCAABCdgYCAAAALQQFBAUHQjsCAABCdgYCAAAALIAQgCUHgjsCAABCdgYCAAAALQQJBAkHwjsCAABCdgYCAAAALIAQgCEGAj8CAABCdgYCAAAAL8AIBDH8gASgCBCECIAEoAgAhAwJAAkACQAJAAkACQCAAKAIUIgQgACgCGCIFTw0AIAAoAgwhBiAAKAIEIQcgBEEDdCEIIAEoAgggAkEDdGohASAAKAIAIQkgACgCCCEKIAAoAhAhCwNAIAcoAgAiACAJKAIIIgxPDQIgBCAJKAIEIABBDGxqIg0oAggiDE8NAyAAIAooAggiDE8NBCAEIAxPDQUgBCALKAIIIgxPDQYgASANKAIEIAhqKwMAIAooAgQiDCAAQQN0aisDAKEgDCAIaisDAKEgBisDAKAgCygCBCAIaisDAKI5AwAgCEEIaiEIIAFBCGohASACQQFqIQIgBSAEQQFqIgRHDQALCyADIAI2AgAPCyAAIAxBkJHAgAAQnYGAgAAACyAEIAxBoJHAgAAQnYGAgAAACyAAIAxBsJHAgAAQnYGAgAAACyAEIAxBwJHAgAAQnYGAgAAACyAEIAxB0JHAgAAQnYGAgAAAC/EBAgl/AXwgASgCBCECIAEoAgAhAwJAAkACQCAAKAIMIgQgACgCECIFTw0AIAAoAgghBiAAKAIEIQcgBEEDdEEIaiEIIAEoAgggAkEDdGohASAAKAIAIQkDQCAEQQFqIgAgCSgCCCIKTw0CIAAgBk8NAyABIAkoAgQgCGorAwCZRAAAAAAAAOA/IAcgCGorAwAiC6EgCyALoqChOQMAIAhBCGohCCABQQhqIQEgAkEBaiECIAAhBCAFIABHDQALCyADIAI2AgAPCyAEQQFqIApBgJPAgAAQnYGAgAAACyAEQQFqIAZBkJPAgAAQnYGAgAAAC9EBAQd/IAEoAgQhAiABKAIAIQMCQAJAAkAgACgCCCIEIAAoAgwiBU8NACAEQQN0IQYgASgCCCACQQN0aiEBIAAoAgAhByAAKAIEIQADQCAEIAcoAggiCE8NAiAEIAAoAggiCE8NAyABIAcoAgQgBmorAwAgACgCBCAGaisDAJmiOQMAIAZBCGohBiABQQhqIQEgAkEBaiECIAUgBEEBaiIERw0ACwsgAyACNgIADwsgBCAIQaCTwIAAEJ2BgIAAAAsgBCAIQbCTwIAAEJ2BgIAAAAvtAQEHfyABKAIEIQIgASgCACEDAkACQAJAIAAoAggiBCAAKAIMIgVPDQAgBEEDdCEGIAEoAgggAkEDdGohASAAKAIAIQcgACgCBCEAA0AgBCAHKAIIIghPDQIgBCAAKAIIIghPDQMgASAHKAIEIAZqKwMARAAAAAAAAPA/RAAAAAAAAAAAIAAoAgQgBmorAwBEAAAAAAAAAABkG6I5AwAgBkEIaiEGIAFBCGohASACQQFqIQIgBSAEQQFqIgRHDQALCyADIAI2AgAPCyAEIAhB4JPAgAAQnYGAgAAACyAEIAhB8JPAgAAQnYGAgAAAC+4BAQd/IAEoAgQhAiABKAIAIQMCQAJAAkAgACgCCCIEIAAoAgwiBU8NACAEQQN0IQYgASgCCCACQQN0aiEBIAAoAgAhByAAKAIEIQADQCAEIAcoAggiCE8NAiAEIAAoAggiCE8NAyABIAcoAgQgBmorAwBEAAAAAAAA8D9EAAAAAAAAAAAgACgCBCAGaisDAJlEAAAAAAAA0D9jG6I5AwAgBkEIaiEGIAFBCGohASACQQFqIQIgBSAEQQFqIgRHDQALCyADIAI2AgAPCyAEIAhBoJTAgAAQnYGAgAAACyAEIAhBsJTAgAAQnYGAgAAAC8gCAgp/AnwgASgCBCECIAEoAgAhAwJAAkACQAJAIAAoAgwiBCAAKAIQIgVPDQAgACgCCCEGIAAoAgQhByAEIAVrIQggBEEDdCEFIAEoAgggAkEDdGohASAAKAIAIQlBACEAA0AgBCAAaiIKIAkoAggiC08NAkQAAAAAAAAAACEMAkAgCSgCBCAFaisDACINRAAAAAAAAAAAYQ0AIAogBk8NBCAKQQJqIAZPDQVEAAAAAAAA+H9EAAAAAAAA8D8gDaYgDSANYhsgByAFaiIKKwMAIApBEGorAwChoiEMCyABIAw5AwAgBUEIaiEFIAFBCGohASAIIABBAWoiAGoNAAsgAiAAaiECCyADIAI2AgAPCyAKIAtBwJTAgAAQnYGAgAAACyAKIAZB0JTAgAAQnYGAgAAACyAKQQJqIAZB4JTAgAAQnYGAgAAAC9sBAQh/IAEoAgQhAiABKAIAIQMCQAJAAkAgACgCCCIEIAAoAgwiBU8NACAEQQN0IQYgASgCCCACQQN0aiEBIAAoAgAhByAAKAIEIQgDQCAEIAcoAggiAE8NAiAEQQFqIgAgCCgCCCIJTw0DIAEgBygCBCAGaisDACAIKAIEIAZqQQhqKwMAmaI5AwAgBkEIaiEGIAFBCGohASACQQFqIQIgACEEIAUgAEcNAAsLIAMgAjYCAA8LIAQgAEHwlMCAABCdgYCAAAALIARBAWogCUGAlcCAABCdgYCAAAAL5QEBCH8gASgCBCECIAEoAgAhAwJAAkACQCAAKAIIIgQgACgCDCIFTw0AIARBA3QhBiABKAIIIAJBA3RqIQEgACgCACEHIAAoAgQhCANAIAQgBygCCCIATw0CIARBAWoiACAIKAIIIglPDQMgAUQAAAAAAADwPyAHKAIEIAZqKwMAoSAIKAIEIAZqQQhqKwMAmaI5AwAgBkEIaiEGIAFBCGohASACQQFqIQIgACEEIAUgAEcNAAsLIAMgAjYCAA8LIAQgAEGQlcCAABCdgYCAAAALIARBAWogCUGglcCAABCdgYCAAAAL3QICCX8CfCABKAIEIQIgASgCACEDAkACQAJAAkAgACgCECIEIAAoAhQiBU8NACAAKAIMIQYgACgCCEEIaiEHIARBA3QhCCABKAIIIAJBA3RqIQEgACgCACEJIAAoAgQhCgNAIAQgCSgCCCIATw0CIAQgCigCCCIATw0DIARBAWohACAJKAIEIAhqKwMAIQsCQAJAIAooAgQgCGorAwBEAAAAAAAAAABkDQACQCAAIAZPDQBEAAAAAAAA8D8gByAIaisDAKEhDAwCCyAEQQFqIAZB0JXAgAAQnYGAgAAACyAAIAZPDQUgByAIaisDACEMCyABIAsgDKE5AwAgCEEIaiEIIAFBCGohASACQQFqIQIgACEEIAUgAEcNAAsLIAMgAjYCAA8LIAQgAEGwlcCAABCdgYCAAAALIAQgAEHAlcCAABCdgYCAAAALIARBAWogBkHglcCAABCdgYCAAAAL5AEBCH8gASgCBCECIAEoAgAhAwJAAkACQCAAKAIIIgQgACgCDCIFTw0AIARBA3QhBiABKAIIIAJBA3RqIQEgACgCACEHIAAoAgQhCANAIARBAWoiACAHKAIIIglPDQIgBCAIKAIIIglPDQMgASAHKAIEIAZqIgRBCGorAwCZIAQrAwCZIAgoAgQgBmorAwCioTkDACAGQQhqIQYgAUEIaiEBIAJBAWohAiAAIQQgBSAARw0ACwsgAyACNgIADwsgBEEBaiAJQYCWwIAAEJ2BgIAAAAsgBCAJQZCWwIAAEJ2BgIAAAAviAQEJfyABKAIEIQIgASgCACEDAkACQAJAIAAoAgwiBCAAKAIQIgVPDQAgACgCBCEGIARBA3QhByABKAIIIAJBA3RqIQEgACgCACEIIAAoAgghAANAIAQgBigCAGoiCSAIKAIIIgpPDQIgBCAAKAIIIgpPDQMgASAIKAIEIAlBA3RqKwMAIAAoAgQgB2orAwCiOQMAIAdBCGohByABQQhqIQEgAkEBaiECIAUgBEEBaiIERw0ACwsgAyACNgIADwsgCSAKQaCWwIAAEJ2BgIAAAAsgBCAKQbCWwIAAEJ2BgIAAAAuKAgEKfyABKAIEIQIgASgCACEDAkACQAJAIAAoAhgiBCAAKAIUIgVNDQAgACgCECEGIAAoAgwhByAAKAIIIQggBCAFayEJIAAoAgAgBUECdGohBCABKAIIIAJBA3RqIQEgACgCBCIKIAUgCiAFSxsiCyAFayEAA0AgAEUNAiAEKAIAIgVB5AJPDQMgASAHIAVBAnQiBWooAgC4RAAAAAAAAOA/oiAIIAVqKAIAuKAgBisDAKM5AwAgAEF/aiEAIARBBGohBCABQQhqIQEgAkEBaiECIAlBf2oiCQ0ACwsgAyACNgIADwsgCyAKQYCXwIAAEJ2BgIAAAAsgBUHkAkGQl8CAABCdgYCAAAALhQIBCX8gASgCBCECIAEoAgAhAwJAAkACQCAAKAIUIgQgACgCECIFTQ0AIAAoAgwhBiAAKAIIIQcgBCAFayEIIAAoAgAgBUECdGohBCABKAIIIAJBA3RqIQEgACgCBCIJIAUgCSAFSxsiCiAFayEAA0AgAEUNAiAEKAIAIgVB5AJPDQMgByAFQQJ0aiIFIAUoAgBBAWoiBTYCACABIAW4RAAAAAAAAOC/oCAGKwMAozkDACAAQX9qIQAgBEEEaiEEIAFBCGohASACQQFqIQIgCEF/aiIIDQALCyADIAI2AgAPCyAKIAlBoJfAgAAQnYGAgAAACyAFQeQCQbCXwIAAEJ2BgIAAAAvVCAMVfwJ8AX8gASgCBCECIAEoAgAhAwJAAkAgACgCACIEIAAoAgQiBUYNAEEAIQYCQCAAKAIIIgcoAgAiCEH/////AU0NAAwCCyAIQQN0IglB+P///wdLDQEgASgCCCEKIAAoAhwhCyAAKAIYIQwgACgCFCENIAAoAhAhDiAAKAIMIQ8gBSAEa0ECdiEQQQAhEQNAIAQgEUECdGooAgAhAEEAIRJBCCETAkAgCUUNABDlgICAAEEIIQYgCSETIAlBCBDkgICAACIBRQ0DIAghEiABIRMLAkACQAJAIA8oAgAiASAAKAIQIglPDQAgACgCDCABQQxsaiIAKAIIIgFFDQIgACgCBCIJIAFBDGxqIRQMAQsgASAJQbCQwIAAEJ2BgIAAAAsDQAJAAkACQAJAAkACQAJAAkAgBygCACIGRQ0AQQAhAUEAIQADQCAAIAkoAggiBU8NAiAAIA0oAggiBU8NAyAAIAwoAggiBU8NBCAAIA4oAggiBU8NBSAOKAIEIAFqIAkoAgQgAWorAwAgDSgCBCABaisDAKEgDCgCBCABaisDAKI5AwAgAUEIaiEBIAYgAEEBaiIARw0ACwsgDigCBCEVAkACQCAOKAIIIhYNAEQR6i2BmZdxPSEXDAELIBZBA3EhAQJAAkACQCAWQQRPDQBBACEGRAAAAAAAAACAIRcMAQsgFkF8cSEFQQAhBkQAAAAAAAAAgCEXIBUhAANAIBcgACsDACIYIBiioCAAQQhqKwMAIhcgF6KgIABBEGorAwAiFyAXoqAgAEEYaisDACIXIBeioCEXIABBIGohACAFIAZBBGoiBkcNAAsgAUUNAQsgFSAGQQN0aiEAA0AgFyAAKwMAIhggGKKgIRcgAEEIaiEAIAFBf2oiAQ0ACwtEEeotgZmXcT0gF58iFyAXIBdiGyIXRBHqLYGZl3E9IBdEEeotgZmXcT1kGyEXCyAWIAggFiAISRsiAEUNBkQAAAAAAADwPyAXIAsoAgC4oqMhF0EAIQYgAEEBRg0FIABBAXEhGSAAQf7///8BcSEWQQAhBiAVIQEgEyEAA0AgACAAKwMAIBcgASsDAKKgOQMAIABBCGoiBSAFKwMAIBcgAUEIaisDAKKgOQMAIAFBEGohASAAQRBqIQAgFiAGQQJqIgZHDQAMBQsLIAAgBUHAkMCAABCdgYCAAAALIAAgBUHQkMCAABCdgYCAAAALIAAgBUHgkMCAABCdgYCAAAALIAAgBUHwkMCAABCdgYCAAAALIBlFDQELIBMgBkEDdCIAaiIBIAErAwAgFyAVIABqKwMAoqA5AwALIAlBDGoiCSAURw0ACwsgCiACQQxsaiIAIAg2AgggACATNgIEIAAgEjYCACACQQFqIQIgEUEBaiIRIBBGDQFBACEGIAcoAgAiCEH/////AUsNAiAIQQN0IglB+P///wdLDQIMAAsLIAMgAjYCAA8LIAYgExCVgYCAAAAL/gICCn8BfiOAgICAAEEwayICJICAgIAAIAEoAgQhAyABKAIAIQQCQAJAIAAoAgAiBSAAKAIEIgZGDQAgACgCCCEHIAVBCGohCCABKAIIIANBDGxqIQkgBiAFa0EMbiEFIAJBGGpBCGohCgNAIAhBfGooAgAhASAIKAIAIQAgAiAHNgIUIAIgASAAQQJ0ajYCECACIAE2AgwgAEEMbCEBAkAgAEGq1arVAE0NAEEAIQsMAwsCQAJAIAENAEEEIQZBACEADAELEOWAgIAAQQQhCyABQQQQ4YCAgAAiBkUNAwsgAkEANgIgIAIgBjYCHCACIAA2AhggAkEANgIoIAIgCjYCJCACIAY2AiwgAkEMaiACQSRqEK+AgIAAIAIgAigCICIANgIIIAIgAikCGCIMNwMAIAkgADYCCCAJIAw3AgAgCEEMaiEIIAlBDGohCSADQQFqIQMgBUF/aiIFDQALCyAEIAM2AgAgAkEwaiSAgICAAA8LIAsgARCVgYCAAAALxwIBCX8gASgCBCECIAEoAgAhAwJAAkAgACgCACIEIAAoAgQiBUYNACAAKAIIIQYgASgCCCACQQxsaiEHIAUgBGtBAnYhCANAIAYoAgQiASAEKAIAIgBJDQIgBigCACEJIAYgASAAazYCBCAGIAkgAEEDdCIBajYCAEEAIQoCQAJAAkAgAEH/////AUsNACABQfj///8HSw0AAkAgAQ0AQQghBUEAIQoMAwsQ5YCAgABBCCEKIAFBCBDhgICAACIFDQEgASEFCyAKIAUQlYGAgAAACyAAIQoLAkAgAEUNACABRQ0AIAUgCSAB/AoAAAsgByAKNgIAIAdBCGogADYCACAHQQRqIAU2AgAgBEEEaiEEIAdBDGohByACQQFqIQIgCEF/aiIIDQALCyADIAI2AgAPC0GQmMCAAEETQaCOwIAAEJuBgIAAAAuMBAMMfwF8B38gASgCBCECIAEoAgAhAwJAAkACQCAAKAIAIgQgACgCBCIFRg0AIAEoAgghBiAAKAIIIQcgBSAEa0ECdiEIIAAoAgwhCSAAKAIQIQpBACELA0AgCSgCCCEBIAcoAgAiDCAEIAtBAnRqKAIAIgBqIg0gDEkNAiANIAFLDQIgDSAKKAIIIgFLDQMCQAJAIAANAEQAAAAAAAAAgCEODAELIAkoAgQhDyAKKAIEIRAgAEEDcSEFAkACQCAAQQRPDQBBACERRAAAAAAAAACAIQ4MAQsgDEEDdCESIABBfHEhE0EAIRFEAAAAAAAAAIAhDiAQIRQgDyEVA0AgDiAVIBJqIgArAwAgFCASaiIBKwMAoqAgAEEIaisDACABQQhqKwMAoqAgAEEQaisDACABQRBqKwMAoqAgAEEYaisDACABQRhqKwMAoqAhDiAUQSBqIRQgFUEgaiEVIBMgEUEEaiIRRw0ACyAFRQ0BCyAPIBFBA3QgDEEDdGoiAWohACAQIAFqIQEDQCAOIAArAwAgASsDAKKgIQ4gAEEIaiEAIAFBCGohASAFQX9qIgUNAAsLIAcgDTYCACAGIAJBA3RqIA45AwAgAkEBaiECIAtBAWoiCyAIRw0ACwsgAyACNgIADwsgDCANIAFB8JHAgAAQnIGAgAAACyAMIA0gAUHgkcCAABCcgYCAAAAL7wkDBn8BfAZ/AkACQAJAAkACQAJAAkACQAJAAkACQCACDQBBBCEDDAELEOWAgIAAIAJBAnQiBEEEEOGAgIAAIgNFDQFBACEFAkAgAkEBRg0AIAJBAXEhBiACQf7///8BcSEHQQAhBSADIQQgASEIA0AgBCAIKAIAQX9qQccAbjYCACAEQQRqIAhBBGooAgBBf2pBxwBuNgIAIARBCGohBCAIQQhqIQggByAFQQJqIgVHDQALIAZFDQELIAMgBUECdCIEaiABIARqKAIAQX9qQccAbjYCAAsQ5YCAgAACQEGgBkEIEOSAgIAAIgUNAEEIQaAGEJWBgIAAAAsgAkEDSQ0BQQIgAmshCEQAAAAAAADwPyACQX5quKMhCSADIQcDQCAIQQJGDQMgCEUNBCAHKAIAQQVsIAdBCGooAgBqIgRB5ABPDQUgBSAEQQN0aiIEIAkgBCsDAKA5AwAgB0EEaiEHIAhBAWoiCEUNAgwACwtBBCAEEJWBgIAAAAsCQCACQQRJDQBEAAAAAAAA8D8gAkF9aiIIuKMhCSADIQcDQCAIQX1GDQIgCEUNAyAHKAIAQQVsIAdBDGooAgBqQRlqIgRB4wBLDQQgBSAEQQN0aiIEIAkgBCsDAKA5AwAgB0EEaiEHIAhBf2oiCA0ACwsCQCACQQVJDQBBBCACayEIRAAAAAAAAPA/IAJBfGq4oyEJIAMhBwNAIAhBBEYNAiAIRQ0DIAcoAgBBBWwgB0EQaigCAGpBMmoiBEHjAEsNBCAFIARBA3RqIgQgCSAEKwMAoDkDACAHQQRqIQcgCEEBaiIIDQALCwJAIAJBBkkNAEQAAAAAAADwPyACQXtqIgi4oyEJIAMhBwNAIAhBe0YNAiAIRQ0DIAcoAgBBBWwgB0EUaigCAGpBywBqIgRB4wBLDQQgBSAEQQN0aiIEIAkgBCsDAKA5AwAgB0EEaiEHIAhBf2oiCA0ACwsQ5YCAgABB6AdBCBDkgICAACIKRQ0DEOWAgIAAQcABQQgQ5ICAgAAiC0UNBCACQX5qIgdFDQYgAkEDSQ0GRAAAAAAAAPA/IAe4oyEJIAMhBANAIARBBGoiBigCAEEFbCAEKAIAQRlsaiAEQQhqKAIAaiIEQf0ATw0GIAogBEEDdGoiBCAJIAQrAwCgOQMAIAFBCGooAgAiCCABQQRqIgwoAgAiBGsgBCAIayAIIARLG0EDbEHjAm4hDSAEIAEoAgAiAWsgASAEayAEIAFLIg4bQQJ0QeMCbiEPAkACQAJAIAggAUkNACAIIARPDQFBAyEEDAILIAghASAORQ0AQQMhBAwBC0EDQQAgBCABSRshBAsCQCANIA9BBmxqIARqIgRBF0sNACALIARBA3RqIgQgCSAEKwMAoDkDACAMIQEgBiEEIAdBf2oiBw0BDAgLCyAEQRhBvJnAgAAQnYGAgAAACyACIAJBzJnAgAAQnYGAgAAACyACIAJB3JnAgAAQnYGAgAAACyAEQeQAQeyZwIAAEJ2BgIAAAAtBCEHoBxCVgYCAAAALQQhBwAEQlYGAgAAACyAEQf0AQayZwIAAEJ2BgIAAAAsgAEEYNgIgIAAgCzYCHCAAQv2AgICAAzcCFCAAIAo2AhAgAELkgICA0A83AgggACAFNgIEIABB5AA2AgACQCACRQ0AIAMgAkECdEEEEOKAgIAACwuX/AQRCX8BfAN/AXwBfwF8Bn8DfAt/A3wEfwJ8A38IfAZ/EHwRfyOAgICAAEHgxwBrIgUkgICAgABBACEGA0AgBSAGaiIHIAI2AgAgB0EMaiACNgIAIAdBCGogAjYCACAHQQRqIAI2AgAgBkEQaiIGQZALRw0AC0EAIQYgBUGII2pBAEGwC/wLACAFQYgjakGwC2oiCCAFQZAL/AoAACAFQcg5aiIJQQBBkAv8CwAgBUIINwLsRCAFQgA3AuREIAVCgICAgMAANwLcRCAFIAI2AthEIAJBAnQhCgJAIAJFDQAgBUHoxABqIQsgBUHcxABqIQwgBUGII2pBIGohDSACuCEOQQAhBwNAAkACQCABIAZqKAIAIg9B5AJPDQACQAJAIA0gD0ECdCIQaiIRKAIARQ0AIAUgByAFKALYRCIPIAcgD0kbNgLYRCAGIAJuIg9BBE8NASAFQYgjaiAPQQN0aiIPIA8rAwBEAAAAAAAA8D+gOQMAIAcgCSAQaigCAGu4IA6jIRICQCAFKALwRCIPIAUoAuhERw0AIAsQuYCAgAALIAUoAuxEIA9BA3RqIBI5AwAgBSAPQQFqNgLwRAwDCyAIIBBqIAc2AgACQCAFKALkRCITIAUoAtxERw0AIAwQt4CAgAALIAUoAuBEIBNBAnRqIA82AgAgBSATQQFqNgLkRAwCCyAPQQRBzJjAgAAQnYGAgAAACyAPQeQCQbyYwIAAEJ2BgIAAAAsgCSAQaiAHNgIAIBEgESgCAEEBajYCACAHQQFqIQcgCiAGQQRqIgZHDQALIAUoAuREIgdBAkkNACAFKALgRCEGAkAgB0EVSQ0AIAYgByAFQd/HAGoQyICAgAAMAQsgBiAHQQEgBUHfxwBqEMOAgIAACyAFIAVBiCNqQfAh/AoAACAFIAS4IhQ5A/AhQQAhESAFQYgjakEAQZAL/AsAIAVBIGohE0GAdSEHAkACQAJAAkACQANAIAVBiCNqIAdqIgZBhAtqIAUgB2oiEEGgC2ooAgAgEWoiETYCACAGQYgLaiAQQaQLaigCACARaiIRNgIAIAZBjAtqIBBBqAtqKAIAIBFqIhE2AgACQCAHDQAgBSACNgKQRkEAIQYgBUEANgKMRiAFIBM2AoRGIAUgAjYC/EUgBSABNgL4RSACQQN0IQcgBSAFQfAhajYCiEYgBSAFQYgjajYCgEYgAkH/////AEsNAkEIIRFBCCEQAkAgAkUNABDlgICAAEEIIQYgB0EIEOGAgIAAIhBFDQMLIAVBADYCgEUgBSAQNgL8RCAFIAI2AvhEIAVBADYClEUgBSAFQfjEAGpBCGo2ApBFIAUgEDYCmEUgBUH4xQBqIAVBkMUAahCrgICAACAFKAL4RCEVIAUoAvxEIRYgBSgCgEUhFyAFIAI2AoxGIAVBADYCiEYgBSACNgL8RSAFIAE2AvhFIAUgBUHwIWo2AoRGIAUgBUGII2o2AoBGAkAgAkUNABDlgICAACAHQQgQ4YCAgAAiEUUNBAsgBUEANgKARSAFIBE2AvxEIAUgAjYC+EQgBUEANgKURSAFIAVB+MQAakEIajYCkEUgBSARNgKYRSAFQfjFAGogBUGQxQBqEKyAgIAAIAUoAvhEIRggBSgC/EQhGSAFKAKARSEaIAVB+MUAaiABIAIQ4ICAgAAQ5YCAgABBMEEEEOGAgIAAIgdFDQQgByAFKQKgRjcCKCAHIAUpAphGNwIgIAcgBSkCkEY3AhggByAFKQKIRjcCECAHIAUpAoBGNwIIIAcgBSkC+EU3AgAgBUEENgKEIiAFIAc2AoAiIAVBBDYC/CEgBSsD8CEhDhDlgICAAEEQQQgQ4YCAgAAiB0UNBSAHIAUoAtAhuCAOozkDCCAHIAUoAughIg24IA6jOQMAQQIhCSAFQQI2AoBGIAUgBzYC/EUgBUECNgL4RUEBIQYDQEEAIQdBACEQA0AgECAFIAdqIhFBIGooAgAiD0EEIA9BBEkbIAZGaiARQSRqKAIAIhBBBCAQQQRJGyAGRmohECAHQQhqIgdBkAtHDQALIBC4IA6jIRICQCAJIAUoAvhFRw0AIAVB+MUAahC5gICAAAsgBSgC/EUgCUEDdGogEjkDACAFIAlBAWoiCTYCgEYgBkEERiIHDQdBBCAGQQFqIAcbIgZBBE0NAAwHCwsgBkGQC2ogEEGsC2ooAgAgEWoiETYCACAHQRBqIQcMAAsLIAYgBxCVgYCAAAALQQggBxCVgYCAAAALQQRBMBCWgYCAAAALQQhBEBCWgYCAAAALIAUrAxggDqMhEiAFKwMQIA6jIRsgBSsDCCAOoyEcIAUrAwAgDqMhHQJAIAUoAvhFIAlrQQNLDQAgBUH4xQBqIAlBBEEIQQgQtYCAgAAgBSgCgEYhCQsgBSgC/EUgCUEDdGoiByASOQMYIAcgGzkDECAHIBw5AwggByAdOQMAIAUgCUEEaiILNgKARiAFKALkISEIAkACQAJAAkAgDUUNACANQQNxIRBBACERQQAhBgJAAkAgDUF/aiIMQQNJDQAgDUH8////AHEhD0EAIREgCCEHQQAhBgNAIAYgBysDAESamZmZmZmpP2VqIAdBCGorAwBEmpmZmZmZqT9laiAHQRBqKwMARJqZmZmZmak/ZWogB0EYaisDAESamZmZmZmpP2VqIQYgB0EgaiEHIA8gEUEEaiIRRw0ACyAQRQ0BCyAIIBFBA3RqIQcDQCAGIAcrAwBEmpmZmZmZqT9laiEGIAdBCGohByAQQX9qIhANAAsLIAa4IA6jIRICQCALIAUoAvhFRw0AIAVB+MUAahC5gICAAAsgBSgC/EUgC0EDdGogEjkDACAFIAlBBWoiCzYCgEYgDUEDcSEQQQAhEUEAIQYCQAJAIAxBA0kNACANQfz///8AcSEPQQAhESAIIQdBACEGA0AgBiAHKwMARJqZmZmZmbk/ZWogB0EIaisDAESamZmZmZm5P2VqIAdBEGorAwBEmpmZmZmZuT9laiAHQRhqKwMARJqZmZmZmbk/ZWohBiAHQSBqIQcgDyARQQRqIhFHDQALIBBFDQELIAggEUEDdGohBwNAIAYgBysDAESamZmZmZm5P2VqIQYgB0EIaiEHIBBBf2oiEA0ACwsgBrggDqMhEgJAIAsgBSgC+EVHDQAgBUH4xQBqELmAgIAACyAFKAL8RSALQQN0aiASOQMAIAUgCUEGaiILNgKARiANQQNxIRBBACERQQAhBgJAAkAgDEEDSQ0AIA1B/P///wBxIQ9BACERIAghB0EAIQYDQCAGIAcrAwBEAAAAAAAA0D9laiAHQQhqKwMARAAAAAAAANA/ZWogB0EQaisDAEQAAAAAAADQP2VqIAdBGGorAwBEAAAAAAAA0D9laiEGIAdBIGohByAPIBFBBGoiEUcNAAsgEEUNAQsgCCARQQN0aiEHA0AgBiAHKwMARAAAAAAAANA/ZWohBiAHQQhqIQcgEEF/aiIQDQALCyAGuCAOoyESAkAgCyAFKAL4RUcNACAFQfjFAGoQuYCAgAALIAUoAvxFIAtBA3RqIBI5AwAgBSAJQQdqIgs2AoBGIA1BA3EhEEEAIRFBACEGAkACQCAMQQNJDQAgDUH8////AHEhD0EAIREgCCEHQQAhBgNAIAYgBysDAEQAAAAAAADgP2VqIAdBCGorAwBEAAAAAAAA4D9laiAHQRBqKwMARAAAAAAAAOA/ZWogB0EYaisDAEQAAAAAAADgP2VqIQYgB0EgaiEHIA8gEUEEaiIRRw0ACyAQRQ0BCyAIIBFBA3RqIQcDQCAGIAcrAwBEAAAAAAAA4D9laiEGIAdBCGohByAQQX9qIhANAAsLIAa4IA6jIRICQCALIAUoAvhFRw0AIAVB+MUAahC5gICAAAsgBSgC/EUgC0EDdGogEjkDACAFIAlBCGoiCzYCgEYgDUEDcSEQQQAhEUEAIQYCQAJAIAxBA0kNACANQfz///8AcSEPQQAhESAIIQdBACEGA0AgBiAHKwMARAAAAAAAAOg/ZWogB0EIaisDAEQAAAAAAADoP2VqIAdBEGorAwBEAAAAAAAA6D9laiAHQRhqKwMARAAAAAAAAOg/ZWohBiAHQSBqIQcgDyARQQRqIhFHDQALIBBFDQELIAggEUEDdGohBwNAIAYgBysDAEQAAAAAAADoP2VqIQYgB0EIaiEHIBBBf2oiEA0ACwsgBrggDqMhEgJAIAsgBSgC+EVHDQAgBUH4xQBqELmAgIAACyAFKAL8RSALQQN0aiASOQMAIAUgCUEJaiILNgKARiANQQNxIRBBACERQQAhBgJAAkAgDEEDSQ0AIA1B/P///wBxIQ9BACERIAghB0EAIQYDQCAGIAcrAwBEAAAAAAAA8D9laiAHQQhqKwMARAAAAAAAAPA/ZWogB0EQaisDAEQAAAAAAADwP2VqIAdBGGorAwBEAAAAAAAA8D9laiEGIAdBIGohByAPIBFBBGoiEUcNAAsgEEUNAQsgCCARQQN0aiEHA0AgBiAHKwMARAAAAAAAAPA/ZWohBiAHQQhqIQcgEEF/aiIQDQALCyAGuCAOoyESIAsgBSgC+EVGDQEgBSgC/EUgC0EDdGogEjkDACAFIAlBCmoiDzYCgEYMAgtEAAAAAAAAAAAgDqMhEgJAIAsgBSgC+EVHDQAgBUH4xQBqELmAgIAACyAFKAL8RSALQQN0aiASOQMAIAUgCUEFaiIHNgKARgJAIAcgBSgC+EVHDQAgBUH4xQBqELmAgIAACyAFKAL8RSAHQQN0aiASOQMAIAUgCUEGaiIHNgKARgJAIAcgBSgC+EVHDQAgBUH4xQBqELmAgIAACyAFKAL8RSAHQQN0aiASOQMAIAUgCUEHaiIHNgKARgJAIAcgBSgC+EVHDQAgBUH4xQBqELmAgIAACyAFKAL8RSAHQQN0aiASOQMAIAUgCUEIaiIHNgKARgJAIAcgBSgC+EVHDQAgBUH4xQBqELmAgIAACyAFKAL8RSAHQQN0aiASOQMAIAUgCUEJaiILNgKARiALIAUoAvhFRg0AIAUoAvxFIAtBA3RqIBI5AwAgBSAJQQpqIg82AoBGRAAAAAAAAACAIRIMAgsgBUH4xQBqELmAgIAAIAUoAvxFIAtBA3RqIBI5AwAgBSAJQQpqIg82AoBGRAAAAAAAAACAIRIgDUUNAQsgDUEDcSEGAkACQCANQX9qQQNPDQBEAAAAAAAAAIAhEkEAIRAMAQsgDUH8////AHEhEUQAAAAAAAAAgCESQQAhECAIIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyAIIBBBA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsgEiANQQEgDUEBSxu4oyESAkAgDyAFKAL4RUcNACAFQfjFAGoQuYCAgAALIAUoAvxFIA9BA3RqIBI5AwAgBSAJQQtqIhE2AoBGRAAAAAAAAACAIRICQAJAAkACQAJAAkACQCAFKALcISIGRQ0AIAUoAtghIQdEAAAAAAAAAIAhEgNAIAcoAgAiEEHkAk8NAiASIBMgEEECdGooAgC4IhtEAAAAAAAA8L+gIBuioCESIAdBBGohByAGQX9qIgYNAAsLAkAgESAFKAL4RUcNACAFQfjFAGoQuYCAgAALIAUoAvxFIBFBA3RqIBIgDqM5AwAgBSAJQQxqNgLAIiAFIAUpAvhFNwO4IkEAIQdBACAEQX9qIh4gBEECSRsiH0EDdCEgIB9B/////wFLDQEgIEH4////B0sNAQJAAkAgHw0AQQghD0EAISEMAQsQ5YCAgABBCCEHICBBCBDhgICAACIPRQ0CIB4hIQsgBEECSQ0DIB5BA3EhESADKwMAIRJBACEJAkACQAJAIARBfmpBA08NACADIQcMAQsgHkF8cSENQQAhCUEAIQcDQCAPIAdqIgYgAyAHaiIQQQhqKwMAIg4gEqE5AwAgBkEIaiAQQRBqKwMAIhIgDqE5AwAgBkEQaiAQQRhqKwMAIg4gEqE5AwAgBkEYaiAQQSBqKwMAIhIgDqE5AwAgB0EgaiEHIA0gCUEEaiIJRw0ACyARRQ0BIAMgB2ohBwsgB0EIaiEHIA8gCUEDdGohBgNAIAYgBysDACIOIBKhOQMAIAdBCGohByAGQQhqIQYgDiESIBFBf2oiEQ0ACwtBACEHIB5BA3QiC0H4////B0sNAhDlgICAAEEIIQcgC0EIEOGAgIAAIg1FDQIgHiEiIB5BA3EhEUEAIQkCQAJAIB5Bf2oiDEEDSQ0AIB5B/P///wBxIQhBACEHQQAhCQNAIA0gB2oiBiAPIAdqIhArAwCZOQMAIAZBCGogEEEIaisDAJk5AwAgBkEQaiAQQRBqKwMAmTkDACAGQRhqIBBBGGorAwCZOQMAIAdBIGohByAIIAlBBGoiCUcNAAsgEUUNAQsgDyAJQQN0IgZqIQcgDSAGaiEGA0AgBiAHKwMAmTkDACAHQQhqIQcgBkEIaiEGIBFBf2oiEQ0ACwsgBSAiNgK4RyAFIA02ArRHIAUgIjYCsEcQ5YCAgAAgC0EIEOGAgIAAIglFDQRBACEGAkAgDEUNACAeQQFxIQggHkH+////AHEhDUEAIQdBACEGA0BEAAAAAAAAAAAhEkQAAAAAAAAAACEOAkAgDyAHaiIQKwMAIhtEAAAAAAAAAABhDQACQCAbIBthDQBEAAAAAAAA+H8hDgwBC0QAAAAAAADwPyAbpiEOCyAJIAdqIhEgDjkDAAJAIBBBCGorAwAiDkQAAAAAAAAAAGENAAJAIA4gDmENAEQAAAAAAAD4fyESDAELRAAAAAAAAPA/IA6mIRILIBFBCGogEjkDACAHQRBqIQcgDSAGQQJqIgZHDQALIAhFDQYLRAAAAAAAAAAAIRICQCAPIAZBA3QiB2orAwAiDkQAAAAAAAAAAGENAEQAAAAAAAD4fyESIA4gDmINAEQAAAAAAADwPyAOpiESCyAJIAdqIBI5AwAMBQsgEEHkAkGcmMCAABCdgYCAAAALIAcgIBCVgYCAAAALIAcgCxCVgYCAAAALQQAhIiAFQQA2ArhHIAVCgICAgIABNwKwR0EIIQkMAQtBCCALEJWBgIAAAAsgBSAiNgLIRyAFIAk2AsRHIAUgIjYCwEdBACEQQQAgIkF/aiIjICJBAkkbIgZBA3QhBwJAAkACQAJAAkACQAJAIAZB/////wFLDQAgB0H4////B0sNAEEIIQ1BACEkQQAhJQJAIAdFDQAQ5YCAgABBCCEQIAdBCBDhgICAACINRQ0BIAYhJQsCQCAiQQJJDQAgI0EDcSERIA8rAwAhEgJAAkAgIkF+akEDTw0AQQAhCSAPIQcMAQsgI0F8cSEIQQAhCUEAIQcDQCANIAdqIgZEAAAAAAAA8D9EAAAAAAAAAAAgEiAPIAdqIhBBCGorAwAiDqJEAAAAAAAAAABjGzkDACAGQQhqRAAAAAAAAPA/RAAAAAAAAAAAIA4gEEEQaisDACISokQAAAAAAAAAAGMbOQMAIAZBEGpEAAAAAAAA8D9EAAAAAAAAAAAgEiAQQRhqKwMAIg6iRAAAAAAAAAAAYxs5AwAgBkEYakQAAAAAAADwP0QAAAAAAAAAACAOIBBBIGorAwAiEqJEAAAAAAAAAABjGzkDACAHQSBqIQcgCCAJQQRqIglHDQALICMhJCARRQ0BIA8gB2ohBwsgB0EIaiEHIA0gCUEDdGohBgNAIAZEAAAAAAAA8D9EAAAAAAAAAAAgEiAHKwMAIg6iRAAAAAAAAAAAYxs5AwAgB0EIaiEHIAZBCGohBiAOIRIgEUF/aiIRDQALICMhJAtBACEQIAVBADYC2EcgBUKAgICAgAE3AtBHQQAgJEF/aiImICRBAkkbIgZBA3QhByAGQf////8BSw0BIAdB+P///wdLDQFBCCELQQAhCEEAIScCQCAHRQ0AEOWAgIAAQQghECAHQQgQ4YCAgAAiC0UNAiAGIScLQQAhBgJAICRBAkkNACAmQQNxIRECQAJAAkAgJEF+aiIoQQNPDQBBACEJIA0hBwwBCyAmQXxxIQxBACEJQQAhBgNAIAsgBmoiECANIAZqIgcrAwAgB0EIaiIIKwMAoEQAAAAAAADgP6I5AwAgEEEIaiAIKwMAIAdBEGoiCCsDAKBEAAAAAAAA4D+iOQMAIBBBEGogCCsDACAHQRhqIggrAwCgRAAAAAAAAOA/ojkDACAQQRhqIAgrAwAgB0EgaisDAKBEAAAAAAAA4D+iOQMAIAZBIGohBiAMIAlBBGoiCUcNAAsgEUUNASANIAZqIQcLIAsgCUEDdGohBgNAIAYgBysDACAHQQhqIgcrAwCgRAAAAAAAAOA/ojkDACAGQQhqIQYgByEHIBFBf2oiEQ0ACwsgJkEDcSEQQQAhBkEAIRECQCAoQQNJDQAgJkF8cSEJQQAhBiALIQdBACERA0AgBiAHKwMARAAAAAAAAPA/YWogB0EIaisDAEQAAAAAAADwP2FqIAdBEGorAwBEAAAAAAAA8D9haiAHQRhqKwMARAAAAAAAAPA/YWohBiAHQSBqIQcgCSARQQRqIhFHDQALICYhCCAQRQ0BCyALIBFBA3RqIQcDQCAGIAcrAwBEAAAAAAAA8D9haiEGIAdBCGohByAQQX9qIhANAAsgJiEICyAGuCAIQQEgCEEBSxu4IimjIRxEAAAAAAAAAAAhDgJAAkAgJA0ARAAAAAAAAACAIRJEAAAAAAAA8D8hHSAcISoMAQsgJEEDcSEGAkACQAJAICZBA08NAEQAAAAAAAAAgCESQQAhEAwBCyAkQXxxIRFEAAAAAAAAAIAhEkEAIRAgDSEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgDSAQQQN0aiEHA0AgEiAHKwMAoCESIAdBCGohByAGQX9qIgYNAAsLIBwgEiAkuCIdoyISIBKioSEqAkAgJEECTw0ARAAAAAAAAACAIRIMAQsgCEUNAyAIQQNxIRBBACEGQQAhEQJAAkAgCEEESQ0AIAhBfHEhCUEAIQYgCyEHQQAhEQNAIAYgBysDAEQAAAAAAAAAAGFqIAdBCGorAwBEAAAAAAAAAABhaiAHQRBqKwMARAAAAAAAAAAAYWogB0EYaisDAEQAAAAAAAAAAGFqIQYgB0EgaiEHIAkgEUEEaiIRRw0ACyAQRQ0BCyALIBFBA3RqIQcgECERA0AgBiAHKwMARAAAAAAAAAAAYWohBiAHQQhqIQcgEUF/aiIRDQALCwJAAkACQCAIQQRPDQBEAAAAAAAAAIAhEkEAIREMAQsgCEEDcSEMIAhBfHEhCUQAAAAAAAAAgCESQQAhESALIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIAkgEUEEaiIRRw0ACyAMRQ0BCyALIBFBA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIBBBf2oiEA0ACwsgCEEDcSEQIBIgCLgiK6MhEgJAAkACQCAIQQRPDQBEAAAAAAAAAIAhDkEAIREMAQsgCEF8cSEJRAAAAAAAAACAIQ5BACERIAshBwNAIA4gBysDACASoSIbIBuioCAHQQhqKwMAIBKhIg4gDqKgIAdBEGorAwAgEqEiDiAOoqAgB0EYaisDACASoSIOIA6ioCEOIAdBIGohByAJIBFBBGoiEUcNAAsgEEUNAQsgCyARQQN0aiEHA0AgDiAHKwMAIBKhIhsgG6KgIQ4gB0EIaiEHIBBBf2oiEA0ACwsgDiAro58hEiAGuCEOC0EAIRAgBUHQxwBqQQBBBEEIQQgQtYCAgAAgBSgC1EciLCAFKALYRyIGQQN0aiIHIBI5AxggByAOICmjOQMQIAcgKjkDCCAHIBw5AwAgBSAGQQRqIi02AthHAkAgJ0UNACALICdBA3RBCBDigICAAAtBACAkQX5qIicgJEEDSRsiKEEDdCEHIChB/////wFLDQMgB0H4////B0sNAwJAAkAgKA0AQQghC0EAISgMAQsQ5YCAgABBCCEQIAdBCBDhgICAACILRQ0ECwJAAkAgJEEDSQ0AAkACQAJAICRBfWoiLg0AQQAhECANIQcMAQsgJEEBcSEvICdBfnEhDEEAIRBBACEHA0AgCyAHaiIRIA0gB2oiBisDACAGQQhqIgkrAwCgIAZBEGoiCCsDAKBEAAAAAAAACECjOQMAIBFBCGogCSsDACAIKwMAoCAGQRhqKwMAoEQAAAAAAAAIQKM5AwAgB0EQaiEHIAwgEEECaiIQRw0ACyAvRQ0BIA0gB2ohBwsgCyAQQQN0aiAHKwMAIAcrAwigIAcrAxCgRAAAAAAAAAhAozkDAAsgJ0EDcSEQQQAhBkEAIRECQAJAIC5BA0kNACAnQXxxIQlBACEGIAshB0EAIREDQCAGIAcrAwBEAAAAAAAA8D9haiAHQQhqKwMARAAAAAAAAPA/YWogB0EQaisDAEQAAAAAAADwP2FqIAdBGGorAwBEAAAAAAAA8D9haiEGIAdBIGohByAJIBFBBGoiEUcNAAsgEEUNAQsgCyARQQN0aiEHA0AgBiAHKwMARAAAAAAAAPA/YWohBiAHQQhqIQcgEEF/aiIQDQALCyAGuCAnuCIpoyEcDAELICRFDQVBACEnRAAAAAAAAPA/ISlEAAAAAAAAAAAhHAsgJEEDcSEGAkACQAJAICZBA08NAEQAAAAAAAAAgCESQQAhEAwBCyAkQXxxIRFEAAAAAAAAAIAhEkEAIRAgDSEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgDSAQQQN0aiEHA0AgEiAHKwMAoCESIAdBCGohByAGQX9qIgYNAAsLIBwgEiAdoyISIBIgEqKioSEqAkAgJEEDTw0ARAAAAAAAAACAIRJEAAAAAAAAAAAhDgwHCyAnRQ0FICdBA3EhEEEAIQZBACERAkACQCAnQQRJDQAgJ0F8cSEJQQAhBiALIQdBACERA0AgBiAHKwMARAAAAAAAAAAAYWogB0EIaisDAEQAAAAAAAAAAGFqIAdBEGorAwBEAAAAAAAAAABhaiAHQRhqKwMARAAAAAAAAAAAYWohBiAHQSBqIQcgCSARQQRqIhFHDQALIBBFDQELIAsgEUEDdGohByAQIREDQCAGIAcrAwBEAAAAAAAAAABhaiEGIAdBCGohByARQX9qIhENAAsLAkACQAJAICdBBE8NAEQAAAAAAAAAgCESQQAhEQwBCyAnQQNxIQggJ0F8cSEJRAAAAAAAAACAIRJBACERIAshBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgCSARQQRqIhFHDQALIAhFDQELIAsgEUEDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgEEF/aiIQDQALCyAnQQNxIRAgEiAnuCIroyESAkACQAJAICdBBE8NAEQAAAAAAAAAgCEOQQAhEQwBCyAnQXxxIQlEAAAAAAAAAIAhDkEAIREgCyEHA0AgDiAHKwMAIBKhIhsgG6KgIAdBCGorAwAgEqEiDiAOoqAgB0EQaisDACASoSIOIA6ioCAHQRhqKwMAIBKhIg4gDqKgIQ4gB0EgaiEHIAkgEUEEaiIRRw0ACyAQRQ0BCyALIBFBA3RqIQcDQCAOIAcrAwAgEqEiGyAboqAhDiAHQQhqIQcgEEF/aiIQDQALCyAOICujnyESIAa4IQ4MBgsgECAHEJWBgIAAAAsgECAHEJWBgIAAAAtBAEEAQaCNwIAAEJ2BgIAAAAsgECAHEJWBgIAAAAtEAAAAAAAAAIAhEkQAAAAAAAAAACEORAAAAAAAAAAARAAAAAAAAACAIB2jIhsgGyAboqKhISpEAAAAAAAA8D8hKUQAAAAAAAAAACEcDAELQQBBAEGgjcCAABCdgYCAAAALIA4gKaMhDgJAIAUoAtBHIC1rQQNLDQAgBUHQxwBqIC1BBEEIQQgQtYCAgAAgBSgC1EchLCAFKALYRyEtCyAsIC1BA3RqIgcgEjkDGCAHIA45AxAgByAqOQMIIAcgHDkDACAFIC1BBGoiLDYC2EcCQCAoRQ0AIAsgKEEDdEEIEOKAgIAAC0EAIQZBACAkQX1qIiggJEEESRsiLUEDdCEHAkACQAJAAkAgLUH/////AUsNACAHQfj///8HSw0AAkACQCAtDQBBCCEMQQAhLQwBCxDlgICAAEEIIQYgB0EIEOGAgIAAIgxFDQELAkACQCAkQQRJDQACQAJAAkAgJEF8aiIuDQBBACEQIA0hBwwBCyAoQQFxIS8gKEF+cSEnQQAhEEEAIQYDQCAMIAZqIhEgDSAGaiIHKwMAIAdBCGoiCSsDAKAgB0EQaiIIKwMAoCAHQRhqIgsrAwCgRAAAAAAAANA/ojkDACARQQhqIAkrAwAgCCsDAKAgCysDAKAgB0EgaisDAKBEAAAAAAAA0D+iOQMAIAZBEGohBiAnIBBBAmoiEEcNAAsgL0UNASANIAZqIQcLIAwgEEEDdGogBysDACAHKwMIoCAHKwMQoCAHKwMYoEQAAAAAAADQP6I5AwALIChBA3EhEEEAIQZBACERAkACQCAuQQNJDQAgKEF8cSEJQQAhBiAMIQdBACERA0AgBiAHKwMARAAAAAAAAPA/YWogB0EIaisDAEQAAAAAAADwP2FqIAdBEGorAwBEAAAAAAAA8D9haiAHQRhqKwMARAAAAAAAAPA/YWohBiAHQSBqIQcgCSARQQRqIhFHDQALIBBFDQELIAwgEUEDdGohBwNAIAYgBysDAEQAAAAAAADwP2FqIQYgB0EIaiEHIBBBf2oiEA0ACwsgBrggKLgiKaMhHAwBCyAkRQ0CQQAhKEQAAAAAAADwPyEpRAAAAAAAAAAAIRwLICRBA3EhBgJAAkACQCAmQQNPDQBEAAAAAAAAAIAhEkEAIRAMAQsgJEF8cSERRAAAAAAAAACAIRJBACEQIA0hBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgESAQQQRqIhBHDQALIAZFDQELIA0gEEEDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgBkF/aiIGDQALCyAcIBIgHaMiEiASoiISIBKioSEqAkAgJEEETw0ARAAAAAAAAACAIRJEAAAAAAAAAAAhDgwECyAoRQ0CIChBA3EhEEEAIQZBACERAkACQCAoQQRJDQAgKEF8cSEJQQAhBiAMIQdBACERA0AgBiAHKwMARAAAAAAAAAAAYWogB0EIaisDAEQAAAAAAAAAAGFqIAdBEGorAwBEAAAAAAAAAABhaiAHQRhqKwMARAAAAAAAAAAAYWohBiAHQSBqIQcgCSARQQRqIhFHDQALIBBFDQELIAwgEUEDdGohByAQIREDQCAGIAcrAwBEAAAAAAAAAABhaiEGIAdBCGohByARQX9qIhENAAsLAkACQAJAIChBBE8NAEQAAAAAAAAAgCESQQAhEQwBCyAoQQNxIQggKEF8cSEJRAAAAAAAAACAIRJBACERIAwhBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgCSARQQRqIhFHDQALIAhFDQELIAwgEUEDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgEEF/aiIQDQALCyAoQQNxIRAgEiAouCIroyESAkACQAJAIChBBE8NAEQAAAAAAAAAgCEOQQAhEQwBCyAoQXxxIQlEAAAAAAAAAIAhDkEAIREgDCEHA0AgDiAHKwMAIBKhIhsgG6KgIAdBCGorAwAgEqEiDiAOoqAgB0EQaisDACASoSIOIA6ioCAHQRhqKwMAIBKhIg4gDqKgIQ4gB0EgaiEHIAkgEUEEaiIRRw0ACyAQRQ0BCyAMIBFBA3RqIQcDQCAOIAcrAwAgEqEiGyAboqAhDiAHQQhqIQcgEEF/aiIQDQALCyAOICujnyESIAa4IQ4MAwsgBiAHEJWBgIAAAAtEAAAAAAAAAIAhEkQAAAAAAAAAACEORAAAAAAAAAAARAAAAAAAAACAIB2jIhsgG6IiGyAboqEhKkQAAAAAAADwPyEpRAAAAAAAAAAAIRwMAQtBAEEAQaCNwIAAEJ2BgIAAAAsgDiApoyEOAkAgBSgC0EcgLGtBA0sNACAFQdDHAGogLEEEQQhBCBC1gICAACAFKALYRyEsCyAFKALURyIoICxBA3RqIgcgEjkDGCAHIA45AxAgByAqOQMIIAcgHDkDACAFICxBBGoiJzYC2EcCQCAtRQ0AIAwgLUEDdEEIEOKAgIAAC0EAIQZBACAkQXtqIgggJEEGSRsiC0EDdCEHAkACQAJAAkAgC0H/////AUsNACAHQfj///8HSw0AAkACQCALDQBBCCEMQQAhCwwBCxDlgICAAEEIIQYgB0EIEOGAgIAAIgxFDQELAkACQCAkQQZJDQAgDCEGIAghECANIQcDQCAGIAcrAwAgB0EIaiIRKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCAHQSBqKwMAoCAHQShqKwMAoEQAAAAAAAAYQKM5AwAgBkEIaiEGIBEhByAQQX9qIhANAAsgCEEDcSEQQQAhBkEAIRECQAJAICRBempBA0kNACAIQXxxIQlBACEGIAwhB0EAIREDQCAGIAcrAwBEAAAAAAAA8D9haiAHQQhqKwMARAAAAAAAAPA/YWogB0EQaisDAEQAAAAAAADwP2FqIAdBGGorAwBEAAAAAAAA8D9haiEGIAdBIGohByAJIBFBBGoiEUcNAAsgEEUNAQsgDCARQQN0aiEHA0AgBiAHKwMARAAAAAAAAPA/YWohBiAHQQhqIQcgEEF/aiIQDQALCyAGuCAIuCIpoyEcDAELICRFDQJBACEIRAAAAAAAAPA/ISlEAAAAAAAAAAAhHAsgJEEDcSEGAkACQAJAICZBA08NAEQAAAAAAAAAgCESQQAhEAwBCyAkQXxxIRFEAAAAAAAAAIAhEkEAIRAgDSEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgDSAQQQN0aiEHA0AgEiAHKwMAoCESIAdBCGohByAGQX9qIgYNAAsLIBwgEiAdoyISIBKiIhIgEiASoqKhISoCQCAkQQZPDQBEAAAAAAAAAIAhEkQAAAAAAAAAACEODAQLIAhFDQIgCEEDcSEQQQAhBkEAIRECQAJAIAhBBEkNACAIQXxxIQlBACEGIAwhB0EAIREDQCAGIAcrAwBEAAAAAAAAAABhaiAHQQhqKwMARAAAAAAAAAAAYWogB0EQaisDAEQAAAAAAAAAAGFqIAdBGGorAwBEAAAAAAAAAABhaiEGIAdBIGohByAJIBFBBGoiEUcNAAsgEEUNAQsgDCARQQN0aiEHIBAhEQNAIAYgBysDAEQAAAAAAAAAAGFqIQYgB0EIaiEHIBFBf2oiEQ0ACwsCQAJAAkAgCEEETw0ARAAAAAAAAACAIRJBACERDAELIAhBA3EhLSAIQXxxIQlEAAAAAAAAAIAhEkEAIREgDCEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByAJIBFBBGoiEUcNAAsgLUUNAQsgDCARQQN0aiEHA0AgEiAHKwMAoCESIAdBCGohByAQQX9qIhANAAsLIAhBA3EhECASIAi4IiujIRICQAJAAkAgCEEETw0ARAAAAAAAAACAIQ5BACERDAELIAhBfHEhCUQAAAAAAAAAgCEOQQAhESAMIQcDQCAOIAcrAwAgEqEiGyAboqAgB0EIaisDACASoSIOIA6ioCAHQRBqKwMAIBKhIg4gDqKgIAdBGGorAwAgEqEiDiAOoqAhDiAHQSBqIQcgCSARQQRqIhFHDQALIBBFDQELIAwgEUEDdGohBwNAIA4gBysDACASoSIbIBuioCEOIAdBCGohByAQQX9qIhANAAsLIA4gK6OfIRIgBrghDgwDCyAGIAcQlYGAgAAAC0QAAAAAAAAAgCESRAAAAAAAAAAAIQ5EAAAAAAAAAABEAAAAAAAAAIAgHaMiGyAboiIbIBsgG6KioSEqRAAAAAAAAPA/ISlEAAAAAAAAAAAhHAwBC0EAQQBBoI3AgAAQnYGAgAAACyAOICmjIQ4CQCAFKALQRyAna0EDSw0AIAVB0McAaiAnQQRBCEEIELWAgIAAIAUoAtRHISggBSgC2EchJwsgKCAnQQN0aiIHIBI5AxggByAOOQMQIAcgKjkDCCAHIBw5AwAgBSAnQQRqIic2AthHAkAgC0UNACAMIAtBA3RBCBDigICAAAtBACEGQQAgJEF4aiILICRBCUkbIghBA3QhBwJAAkACQAJAIAhB/////wFLDQAgB0H4////B0sNAAJAAkAgCA0AQQghDEEAIQgMAQsQ5YCAgABBCCEGIAdBCBDhgICAACIMRQ0BCwJAAkAgJEEJSQ0AIAwhBiALIRAgDSEHA0AgBiAHKwMAIAdBCGoiESsDAKAgB0EQaisDAKAgB0EYaisDAKAgB0EgaisDAKAgB0EoaisDAKAgB0EwaisDAKAgB0E4aisDAKAgB0HAAGorAwCgRAAAAAAAACJAozkDACAGQQhqIQYgESEHIBBBf2oiEA0ACyAkQQNxIRBBACEGQQAhEQJAAkAgJEF3akEDSQ0AIAtBfHEhCUEAIQYgDCEHQQAhEQNAIAYgBysDAEQAAAAAAADwP2FqIAdBCGorAwBEAAAAAAAA8D9haiAHQRBqKwMARAAAAAAAAPA/YWogB0EYaisDAEQAAAAAAADwP2FqIQYgB0EgaiEHIAkgEUEEaiIRRw0ACyAQRQ0BCyAMIBFBA3RqIQcDQCAGIAcrAwBEAAAAAAAA8D9haiEGIAdBCGohByAQQX9qIhANAAsLIAa4IAu4IimjIRwMAQsgJEUNAkEAIQtEAAAAAAAA8D8hKUQAAAAAAAAAACEcCyAkQQNxIQYCQAJAAkAgJkEDTw0ARAAAAAAAAACAIRJBACEQDAELICRBfHEhEUQAAAAAAAAAgCESQQAhECANIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyANIBBBA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsgHCASIB2jIhIgEiASoiISIBKiIhIgEqKioSEqAkAgJEEJTw0ARAAAAAAAAACAIRJEAAAAAAAAAAAhDgwECyALRQ0CIAtBA3EhEEEAIQZBACERAkACQCALQQRJDQAgC0F8cSEJQQAhBiAMIQdBACERA0AgBiAHKwMARAAAAAAAAAAAYWogB0EIaisDAEQAAAAAAAAAAGFqIAdBEGorAwBEAAAAAAAAAABhaiAHQRhqKwMARAAAAAAAAAAAYWohBiAHQSBqIQcgCSARQQRqIhFHDQALIBBFDQELIAwgEUEDdGohByAQIREDQCAGIAcrAwBEAAAAAAAAAABhaiEGIAdBCGohByARQX9qIhENAAsLAkACQAJAIAtBBE8NAEQAAAAAAAAAgCESQQAhEQwBCyALQQNxIS0gC0F8cSEJRAAAAAAAAACAIRJBACERIAwhBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgCSARQQRqIhFHDQALIC1FDQELIAwgEUEDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgEEF/aiIQDQALCyALQQNxIRAgEiALuCIroyESAkACQAJAIAtBBE8NAEQAAAAAAAAAgCEOQQAhEQwBCyALQXxxIQlEAAAAAAAAAIAhDkEAIREgDCEHA0AgDiAHKwMAIBKhIhsgG6KgIAdBCGorAwAgEqEiDiAOoqAgB0EQaisDACASoSIOIA6ioCAHQRhqKwMAIBKhIg4gDqKgIQ4gB0EgaiEHIAkgEUEEaiIRRw0ACyAQRQ0BCyAMIBFBA3RqIQcDQCAOIAcrAwAgEqEiGyAboqAhDiAHQQhqIQcgEEF/aiIQDQALCyAOICujnyESIAa4IQ4MAwsgBiAHEJWBgIAAAAtEAAAAAAAAAIAhEkQAAAAAAAAAACEORAAAAAAAAAAARAAAAAAAAACAIB2jIhsgGyAboiIbIBuiIhsgG6KioSEqRAAAAAAAAPA/ISlEAAAAAAAAAAAhHAwBC0EAQQBBoI3AgAAQnYGAgAAACyAOICmjIQ4CQCAFKALQRyAna0EDSw0AIAVB0McAaiAnQQRBCEEIELWAgIAAIAUoAtRHISggBSgC2EchJwsgKCAnQQN0aiIHIBI5AxggByAOOQMQIAcgKjkDCCAHIBw5AwAgBSAnQQRqIgs2AthHAkAgCEUNACAMIAhBA3RBCBDigICAAAtEAAAAAAAAAIAhEkQAAAAAAAAAgCEOAkAgBSgCuEciCUUNACAFKAK0RyEIIAlBA3EhBgJAAkAgCUEETw0ARAAAAAAAAACAIQ5BACEQDAELIAlBfHEhEUQAAAAAAAAAgCEOQQAhECAIIQcDQCAOIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIQ4gB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyAIIBBBA3RqIQcDQCAOIAcrAwCgIQ4gB0EIaiEHIAZBf2oiBg0ACwsgBSAOIAlBASAJQQFLG7ijOQOQRyAFQQE2AqBHIAUgIzYChEZBACEQIAVBADYCgEYgBSAFQaDHAGo2AvxFIAUgBUHAxwBqNgL4RSAFQfjEAGogBUH4xQBqEI6AgIAAIAUoAvxEIScCQCAFKAKARSIJRQ0AIAlBA3EhBkQAAAAAAAAAgCESAkAgCUEESQ0AIAlBfHEhEUQAAAAAAAAAgCESQQAhECAnIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyAnIBBBA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsgBSAjNgKIRkEAIRAgBUEANgKERiAJQQEgCUEBSxu4IRsgBSAFQaDHAGo2AoBGIAUgBUGQxwBqNgL8RSAFIAVBsMcAajYC+EUgBUGQxQBqIAVB+MUAahCPgICAAEQAAAAAAAAAgCEOIAUoApRFISMCQCAFKAKYRSIJRQ0AIAlBA3EhBkQAAAAAAAAAgCEOAkAgCUEESQ0AIAlBfHEhEUQAAAAAAAAAgCEOQQAhECAjIQcDQCAOIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIQ4gB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyAjIBBBA3RqIQcDQCAOIAcrAwCgIQ4gB0EIaiEHIAZBf2oiBg0ACwsgEiAboyESIA4gCUEBIAlBAUsbuKMhDgJAIAUoAtBHIAtrQQFLDQAgBUHQxwBqIAtBAkEIQQgQtYCAgAAgBSgC2EchCwsgBSgC1EciDCALQQN0aiIHIA45AwggByASOQMAIAUgC0ECaiIINgLYRwJAIAUoApBFIgdFDQAgIyAHQQN0QQgQ4oCAgAALAkAgBSgC+EQiB0UNACAnIAdBA3RBCBDigICAAAsgBUECNgKgRyAFICJBfmoiJzYChEZBACEQIAVBADYCgEYgBSAFQaDHAGo2AvxFIAUgBUHAxwBqNgL4RSAFQfjEAGogBUH4xQBqEI6AgIAARAAAAAAAAACAIRIgBSgC/EQhC0QAAAAAAAAAgCEOAkAgBSgCgEUiCUUNACAJQQNxIQZEAAAAAAAAAIAhDgJAIAlBBEkNACAJQXxxIRFEAAAAAAAAAIAhDkEAIRAgCyEHA0AgDiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCEOIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgCyAQQQN0aiEHA0AgDiAHKwMAoCEOIAdBCGohByAGQX9qIgYNAAsLIAUgJzYCiEZBACEQIAVBADYChEYgCUEBIAlBAUsbuCEbIAUgBUGgxwBqNgKARiAFIAVBkMcAajYC/EUgBSAFQbDHAGo2AvhFIAVBkMUAaiAFQfjFAGoQj4CAgAAgBSgClEUhJwJAIAUoAphFIglFDQAgCUEDcSEGRAAAAAAAAACAIRICQCAJQQRJDQAgCUF8cSERRAAAAAAAAACAIRJBACEQICchBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgESAQQQRqIhBHDQALIAZFDQELICcgEEEDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgBkF/aiIGDQALCyAOIBujIQ4gEiAJQQEgCUEBSxu4oyESAkAgBSgC0EcgCGtBAUsNACAFQdDHAGogCEECQQhBCBC1gICAACAFKALURyEMIAUoAthHIQgLIAwgCEEDdGoiByASOQMIIAcgDjkDACAFIAhBAmoiCDYC2EcCQCAFKAKQRSIHRQ0AICcgB0EDdEEIEOKAgIAACwJAIAUoAvhEIgdFDQAgCyAHQQN0QQgQ4oCAgAALIAVBAzYCoEcgBSAiQX1qIgs2AoRGQQAhECAFQQA2AoBGIAUgBUGgxwBqNgL8RSAFIAVBwMcAajYC+EUgBUH4xABqIAVB+MUAahCOgICAAEQAAAAAAAAAgCESRAAAAAAAAACAIQ4CQCAFKAKARSIJRQ0AIAUoAvxEIScgCUEDcSEGRAAAAAAAAACAIQ4CQCAJQQRJDQAgCUF8cSERRAAAAAAAAACAIQ5BACEQICchBwNAIA4gBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhDiAHQSBqIQcgESAQQQRqIhBHDQALIAZFDQELICcgEEEDdGohBwNAIA4gBysDAKAhDiAHQQhqIQcgBkF/aiIGDQALCyAFIAs2AohGQQAhECAFQQA2AoRGIAlBASAJQQFLG7ghGyAFIAVBoMcAajYCgEYgBSAFQZDHAGo2AvxFIAUgBUGwxwBqNgL4RSAFQZDFAGogBUH4xQBqEI+AgIAAAkAgBSgCmEUiCUUNACAFKAKURSELIAlBA3EhBkQAAAAAAAAAgCESAkAgCUEESQ0AIAlBfHEhEUQAAAAAAAAAgCESQQAhECALIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyALIBBBA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsgDiAboyEOIBIgCUEBIAlBAUsbuKMhEgJAIAUoAtBHIAhrQQFLDQAgBUHQxwBqIAhBAkEIQQgQtYCAgAAgBSgC1EchDCAFKALYRyEICyAMIAhBA3RqIgcgEjkDCCAHIA45AwAgBSAIQQJqIgg2AthHAkAgBSgCkEUiB0UNACAFKAKURSAHQQN0QQgQ4oCAgAALAkAgBSgC+EQiB0UNACAFKAL8RCAHQQN0QQgQ4oCAgAALIAVBBDYCoEcgBSAiQXxqIgs2AoRGQQAhECAFQQA2AoBGIAUgBUGgxwBqNgL8RSAFIAVBwMcAajYC+EUgBUH4xABqIAVB+MUAahCOgICAAEQAAAAAAAAAgCESIAUoAvxEIQxEAAAAAAAAAIAhDgJAIAUoAoBFIglFDQAgCUEDcSEGRAAAAAAAAACAIQ4CQCAJQQRJDQAgCUF8cSERRAAAAAAAAACAIQ5BACEQIAwhBwNAIA4gBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhDiAHQSBqIQcgESAQQQRqIhBHDQALIAZFDQELIAwgEEEDdGohBwNAIA4gBysDAKAhDiAHQQhqIQcgBkF/aiIGDQALCyAFIAs2AohGQQAhECAFQQA2AoRGIAlBASAJQQFLG7ghGyAFIAVBoMcAajYCgEYgBSAFQZDHAGo2AvxFIAUgBUGwxwBqNgL4RSAFQZDFAGogBUH4xQBqEI+AgIAAIAUoApRFIScCQCAFKAKYRSIJRQ0AIAlBA3EhBkQAAAAAAAAAgCESAkAgCUEESQ0AIAlBfHEhEUQAAAAAAAAAgCESQQAhECAnIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyAnIBBBA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsgDiAboyEOIBIgCUEBIAlBAUsbuKMhEgJAIAUoAtBHIAhrQQFLDQAgBUHQxwBqIAhBAkEIQQgQtYCAgAAgBSgC2EchCAsgBSgC1EciCyAIQQN0aiIHIBI5AwggByAOOQMAIAUgCEECaiIINgLYRwJAIAUoApBFIgdFDQAgJyAHQQN0QQgQ4oCAgAALAkAgBSgC+EQiB0UNACAMIAdBA3RBCBDigICAAAsgBUEGNgKgRyAFICJBemoiJzYChEZBACEQIAVBADYCgEYgBSAFQaDHAGo2AvxFIAUgBUHAxwBqNgL4RSAFQfjEAGogBUH4xQBqEI6AgIAARAAAAAAAAACAIRIgBSgC/EQhDEQAAAAAAAAAgCEOAkAgBSgCgEUiCUUNACAJQQNxIQZEAAAAAAAAAIAhDgJAIAlBBEkNACAJQXxxIRFEAAAAAAAAAIAhDkEAIRAgDCEHA0AgDiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCEOIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgDCAQQQN0aiEHA0AgDiAHKwMAoCEOIAdBCGohByAGQX9qIgYNAAsLIAUgJzYCiEZBACEQIAVBADYChEYgCUEBIAlBAUsbuCEbIAUgBUGgxwBqNgKARiAFIAVBkMcAajYC/EUgBSAFQbDHAGo2AvhFIAVBkMUAaiAFQfjFAGoQj4CAgAAgBSgClEUhJwJAIAUoAphFIglFDQAgCUEDcSEGRAAAAAAAAACAIRICQCAJQQRJDQAgCUF8cSERRAAAAAAAAACAIRJBACEQICchBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgESAQQQRqIhBHDQALIAZFDQELICcgEEEDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgBkF/aiIGDQALCyAOIBujIQ4gEiAJQQEgCUEBSxu4oyESAkAgBSgC0EcgCGtBAUsNACAFQdDHAGogCEECQQhBCBC1gICAACAFKALURyELIAUoAthHIQgLIAsgCEEDdGoiByASOQMIIAcgDjkDACAFIAhBAmoiCDYC2EcCQCAFKAKQRSIHRQ0AICcgB0EDdEEIEOKAgIAACwJAIAUoAvhEIgdFDQAgDCAHQQN0QQgQ4oCAgAALIAVBCDYCoEcgBSAiQXhqIgw2AoRGQQAhECAFQQA2AoBGIAUgBUGgxwBqNgL8RSAFIAVBwMcAajYC+EUgBUH4xABqIAVB+MUAahCOgICAAEQAAAAAAAAAgCESRAAAAAAAAACAIQ4CQCAFKAKARSIJRQ0AIAUoAvxEIScgCUEDcSEGRAAAAAAAAACAIQ4CQCAJQQRJDQAgCUF8cSERRAAAAAAAAACAIQ5BACEQICchBwNAIA4gBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhDiAHQSBqIQcgESAQQQRqIhBHDQALIAZFDQELICcgEEEDdGohBwNAIA4gBysDAKAhDiAHQQhqIQcgBkF/aiIGDQALCyAFIAw2AohGQQAhECAFQQA2AoRGIAlBASAJQQFLG7ghGyAFIAVBoMcAajYCgEYgBSAFQZDHAGo2AvxFIAUgBUGwxwBqNgL4RSAFQZDFAGogBUH4xQBqEI+AgIAAAkAgBSgCmEUiCUUNACAFKAKURSEMIAlBA3EhBkQAAAAAAAAAgCESAkAgCUEESQ0AIAlBfHEhEUQAAAAAAAAAgCESQQAhECAMIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyAMIBBBA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsgDiAboyEOIBIgCUEBIAlBAUsbuKMhEgJAIAUoAtBHIAhrQQFLDQAgBUHQxwBqIAhBAkEIQQgQtYCAgAAgBSgC1EchCyAFKALYRyEICyALIAhBA3RqIgcgEjkDCCAHIA45AwAgBSAIQQJqIiI2AthHAkAgBSgCkEUiB0UNACAFKAKURSAHQQN0QQgQ4oCAgAALAkAgBSgC+EQiB0UNACAFKAL8RCAHQQN0QQgQ4oCAgAALIAVCADcDoEcgBUKAgICAgIDApMAANwP4RCAFIAVB+MQAajYCmEUgBSAFQaDHAGo2ApRFIAUgBUGwxwBqNgKQRQJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQCAkDQBBACEJRAAAAAAAAOA/IQ4MAQsgBSgCuEciByAmTQ0DIAUoArRHIQZBACEIQQAhEQJAAkAgJkUNACAkQQFxIQsgJEH+////AHEhCUEAIQggBiEQQQAhEQNAIAggECsDACISRAAAAAAAAAAAZiASRAAAAAAAAElAY3FqIBBBCGorAwAiEkQAAAAAAAAAAGYgEkQAAAAAAABJQGNxaiEIIBBBEGohECAJIBFBAmoiEUcNAAsgC0UNAQsgCCAGIBFBA3RqKwMAIhJEAAAAAAAAAABmIBJEAAAAAAAASUBjcWohCAtBACEjQQAhC0EAIQwCQAJAICZFDQAgJEEBcSEoICRB/v///wBxISdBACELIA0hCSAGIRBBACEMA0BBACERAkAgECsDACISRAAAAAAAAAAAZkUNAEEAIREgEkQAAAAAAABJQGNFDQAgCSsDAEQAAAAAAAAAAGQhEQsgESALaiELQQAhEQJAIBBBCGorAwAiEkQAAAAAAAAAAGZFDQAgEkQAAAAAAABJQGNFDQAgCUEIaisDAEQAAAAAAAAAAGQhEQsgCUEQaiEJIBBBEGohECARIAtqIQsgJyAMQQJqIgxHDQALIChFDQELAkAgBiAMQQN0aisDACISRAAAAAAAAAAAZkUNACASRAAAAAAAAElAY0UNACANIAxBA3RqKwMARAAAAAAAAAAAZCEjCyAjIAtqIQsLIAu4RAAAAAAAAOA/oCAIQQFquKMhDkEAIQlBACEQA0AgByAQIghGDQIgCEEBaiEQQQAhEQJAIAYrAwAiEkQAAAAAAAAAAGZFDQAgEkQAAAAAAABJQGNFDQAgECAHTw0EIAZBCGorAwBEAAAAAAAASUBjIRELIAZBCGohBiARIAlqIQkgJCAQRw0ACwsgBSAENgKARiAFIAM2AvxFIAm4IB2jIRIgBSAFQZDFAGo2AvhFICQgBUH4xQBqEJmAgIAAIRsCQCAFKALQRyAia0ECSw0AIAVB0McAaiAiQQNBCEEIELWAgIAAIAUoAthHISILIAUoAtRHIiMgIkEDdGoiByAbOQMQIAcgEjkDCCAHIA45AwAgBSAiQQNqIiI2AthHIAVCgICAgICAwKTAADcDoEcgBUKAgICAgIDArMAANwP4RCAFIAVB+MQAajYCmEUgBSAFQaDHAGo2ApRFIAUgBUGwxwBqNgKQRQJAAkAgJA0AQQAhCUQAAAAAAADgPyEODAELIAUoArhHIgcgJk0NAyAFKAK0RyEGQQAhCEEAIRECQAJAICZFDQAgJEEBcSELICRB/v///wBxIQlBACEIIAYhEEEAIREDQCAIIBArAwAiEkQAAAAAAABJQGYgEkQAAAAAAABZQGNxaiAQQQhqKwMAIhJEAAAAAAAASUBmIBJEAAAAAAAAWUBjcWohCCAQQRBqIRAgCSARQQJqIhFHDQALIAtFDQELIAggBiARQQN0aisDACISRAAAAAAAAElAZiASRAAAAAAAAFlAY3FqIQgLQQAhKEEAIQtBACEMAkACQCAmRQ0AICRBAXEhLSAkQf7///8AcSEnQQAhCyANIQkgBiEQQQAhDANAQQAhEQJAIBArAwAiEkQAAAAAAABJQGZFDQBBACERIBJEAAAAAAAAWUBjRQ0AIAkrAwBEAAAAAAAAAABkIRELIBEgC2ohC0EAIRECQCAQQQhqKwMAIhJEAAAAAAAASUBmRQ0AIBJEAAAAAAAAWUBjRQ0AIAlBCGorAwBEAAAAAAAAAABkIRELIAlBEGohCSAQQRBqIRAgESALaiELICcgDEECaiIMRw0ACyAtRQ0BCwJAIAYgDEEDdGorAwAiEkQAAAAAAABJQGZFDQAgEkQAAAAAAABZQGNFDQAgDSAMQQN0aisDAEQAAAAAAAAAAGQhKAsgKCALaiELCyALuEQAAAAAAADgP6AgCEEBarijIQ5BACEJQQAhEANAIAcgECIIRg0FIAhBAWohEEEAIRECQCAGKwMAIhJEAAAAAAAASUBmRQ0AIBJEAAAAAAAAWUBjRQ0AIBAgB08NByAGQQhqKwMARAAAAAAAAFlAYyERCyAGQQhqIQYgESAJaiEJICQgEEcNAAsLIAUgBDYCgEYgBSADNgL8RSAJuCAdoyESIAUgBUGQxQBqNgL4RSAkIAVB+MUAahCZgICAACEbAkAgBSgC0EcgImtBAksNACAFQdDHAGogIkEDQQhBCBC1gICAACAFKALURyEjIAUoAthHISILICMgIkEDdGoiByAbOQMQIAcgEjkDCCAHIA45AwAgBSAiQQNqIiI2AthHIAVCgICAgICAwKzAADcDoEcgBUKAgICAgIDAtMAANwP4RCAFIAVB+MQAajYCmEUgBSAFQaDHAGo2ApRFIAUgBUGwxwBqNgKQRQJAAkAgJA0AQQAhCUQAAAAAAADgPyEODAELIAUoArhHIgcgJk0NAyAFKAK0RyEGQQAhCEEAIRECQAJAICZFDQAgJEEBcSELICRB/v///wBxIQlBACEIIAYhEEEAIREDQCAIIBArAwAiEkQAAAAAAABZQGYgEkQAAAAAAABpQGNxaiAQQQhqKwMAIhJEAAAAAAAAWUBmIBJEAAAAAAAAaUBjcWohCCAQQRBqIRAgCSARQQJqIhFHDQALIAtFDQELIAggBiARQQN0aisDACISRAAAAAAAAFlAZiASRAAAAAAAAGlAY3FqIQgLQQAhKEEAIQtBACEMAkACQCAmRQ0AICRBAXEhLSAkQf7///8AcSEnQQAhCyANIQkgBiEQQQAhDANAQQAhEQJAIBArAwAiEkQAAAAAAABZQGZFDQBBACERIBJEAAAAAAAAaUBjRQ0AIAkrAwBEAAAAAAAAAABkIRELIBEgC2ohC0EAIRECQCAQQQhqKwMAIhJEAAAAAAAAWUBmRQ0AIBJEAAAAAAAAaUBjRQ0AIAlBCGorAwBEAAAAAAAAAABkIRELIAlBEGohCSAQQRBqIRAgESALaiELICcgDEECaiIMRw0ACyAtRQ0BCwJAIAYgDEEDdGorAwAiEkQAAAAAAABZQGZFDQAgEkQAAAAAAABpQGNFDQAgDSAMQQN0aisDAEQAAAAAAAAAAGQhKAsgKCALaiELCyALuEQAAAAAAADgP6AgCEEBarijIQ5BACEJQQAhEANAIAcgECIIRg0HIAhBAWohEEEAIRECQCAGKwMAIhJEAAAAAAAAWUBmRQ0AIBJEAAAAAAAAaUBjRQ0AIBAgB08NCSAGQQhqKwMARAAAAAAAAGlAYyERCyAGQQhqIQYgESAJaiEJICQgEEcNAAsLIAUgBDYCgEYgBSADNgL8RSAJuCAdoyESIAUgBUGQxQBqNgL4RSAkIAVB+MUAahCZgICAACEbAkAgBSgC0EcgImtBAksNACAFQdDHAGogIkEDQQhBCBC1gICAACAFKALURyEjIAUoAthHISILICMgIkEDdGoiByAbOQMQIAcgEjkDCCAHIA45AwAgBSAiQQNqIiI2AthHIAVCgICAgICAwLTAADcDoEcgBUKAgICAgICQu8AANwP4RCAFIAVB+MQAajYCmEUgBSAFQaDHAGo2ApRFIAUgBUGwxwBqNgKQRQJAAkAgJA0AQQAhCUQAAAAAAADgPyEODAELIAUoArhHIgcgJk0NAyAFKAK0RyEGQQAhCEEAIRECQAJAICZFDQAgJEEBcSELICRB/v///wBxIQlBACEIIAYhEEEAIREDQCAIIBArAwAiEkQAAAAAAABpQGYgEkQAAAAAAEB2QGNxaiAQQQhqKwMAIhJEAAAAAAAAaUBmIBJEAAAAAABAdkBjcWohCCAQQRBqIRAgCSARQQJqIhFHDQALIAtFDQELIAggBiARQQN0aisDACISRAAAAAAAAGlAZiASRAAAAAAAQHZAY3FqIQgLQQAhI0EAIQtBACEMAkACQCAmRQ0AICRBAXEhJiAkQf7///8AcSEnQQAhCyANIQkgBiEQQQAhDANAQQAhEQJAIBArAwAiEkQAAAAAAABpQGZFDQBBACERIBJEAAAAAABAdkBjRQ0AIAkrAwBEAAAAAAAAAABkIRELIBEgC2ohC0EAIRECQCAQQQhqKwMAIhJEAAAAAAAAaUBmRQ0AIBJEAAAAAABAdkBjRQ0AIAlBCGorAwBEAAAAAAAAAABkIRELIAlBEGohCSAQQRBqIRAgESALaiELICcgDEECaiIMRw0ACyAmRQ0BCwJAIAYgDEEDdGorAwAiEkQAAAAAAABpQGZFDQAgEkQAAAAAAEB2QGNFDQAgDSAMQQN0aisDAEQAAAAAAAAAAGQhIwsgIyALaiELCyALuEQAAAAAAADgP6AgCEEBarijIQ5BACEJQQAhEANAIAcgECIIRg0JIAhBAWohEEEAIRECQCAGKwMAIhJEAAAAAAAAaUBmRQ0AIBJEAAAAAABAdkBjRQ0AIBAgB08NCyAGQQhqKwMARAAAAAAAQHZAYyERCyAGQQhqIQYgESAJaiEJICQgEEcNAAsLIAUgBDYCgEYgBSADNgL8RSAJuCAdoyESIAUgBUGQxQBqNgL4RSAkIAVB+MUAahCZgICAACEbAkAgBSgC0EcgImtBAksNACAFQdDHAGogIkEDQQhBCBC1gICAACAFKALYRyEiCyAFKALURyAiQQN0aiIHIBs5AxAgByASOQMIIAcgDjkDACAFICJBA2o2AtAiIAUgBSkC0Ec3A8giAkAgJUUNACANICVBA3RBCBDigICAAAsCQCAFKALARyIHRQ0AIAUoAsRHIAdBA3RBCBDigICAAAsCQCAFKAKwRyIHRQ0AIAUoArRHIAdBA3RBCBDigICAAAsCQCAhRQ0AIA8gIUEDdEEIEOKAgIAACyAFQQA2AthHIAVCgICAgIABNwLQRyAFQoqAgICAAjcCmEYgBUKFgICAgAE3ApBGIAVCg4CAgMAANwKIRiAFQoGAgIAgNwKARiAFQoCAgICAATcC+EUgBUH4xQBqQQhqISNBCCEiQQAhC0EAIQwDQCAFICMgDEECdGooAgAiCTYCwEcgBUEANgKcRSAFIBk2ApBFIAUgGjYClEUgBSAaIAlrIgg2AqBFIAUgBUHAxwBqNgKYRSAFQfjEAGogBUGQxQBqEI2AgIAAIAUoAvxEIQ0CQAJAIAUoAoBFIg8NAEQAAAAAAAAAgCEbRAAAAAAAAACAIQ4MAQsgD0EDcSEGAkACQAJAIA9BBEkiJEUNAEQAAAAAAAAAgCEbQQAhEAwBCyAPQXxxIRFEAAAAAAAAAIAhG0EAIRAgDSEHA0AgGyAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCEbIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgDSAQQQN0aiEHIAYhEANAIBsgBysDAKAhGyAHQQhqIQcgEEF/aiIQDQALCyAPQQNxIScCQAJAAkAgJEUNAEQAAAAAAAAAgCESQQAhEAwBCyAPQXxxIRFEAAAAAAAAAIAhEkEAIRAgDSEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByARIBBBBGoiEEcNAAsgJ0UNAQsgDSAQQQN0aiEHIAYhEANAIBIgBysDAKAhEiAHQQhqIQcgEEF/aiIQDQALCyASIA+4Ih2jIRICQAJAAkAgJEUNAEQAAAAAAAAAgCEOQQAhEAwBCyAPQXxxIRFEAAAAAAAAAIAhDkEAIRAgDSEHA0AgDiAHKwMAIBKhIhwgHKKgIAdBCGorAwAgEqEiDiAOoqAgB0EQaisDACASoSIOIA6ioCAHQRhqKwMAIBKhIg4gDqKgIQ4gB0EgaiEHIBEgEEEEaiIQRw0ACyAnRQ0BCyANIBBBA3RqIQcDQCAOIAcrAwAgEqEiHCAcoqAhDiAHQQhqIQcgBkF/aiIGDQALCyAbIB2jIRsgDiAdo58hDgsCQAJAIBogCUcNAEEAIQZEAAAAAAAA8D8hEkQAAAAAAAAAACEcRAAAAAAAAAAAIR0MAQsgDyAIQX9qTQ0LIAhBA3EhEUEAIQZBACEQAkACQCAIQQRJIiQNACAIQXxxIQ9BACEGIA0hB0EAIRADQCAGIAcrAwBEmpmZmZmZqT9jaiAHQQhqKwMARJqZmZmZmak/Y2ogB0EQaisDAESamZmZmZmpP2NqIAdBGGorAwBEmpmZmZmZqT9jaiEGIAdBIGohByAPIBBBBGoiEEcNAAsgEUUNAQsgDSAQQQN0aiEHIBEhEANAIAYgBysDAESamZmZmZmpP2NqIQYgB0EIaiEHIBBBf2oiEA0ACwsgCEEDcSEnQQAhEEEAIQ8CQAJAICQNACAIQXxxIQlBACEQIA0hB0EAIQ8DQCAQIAcrAwBEAAAAAAAA4D9kaiAHQQhqKwMARAAAAAAAAOA/ZGogB0EQaisDAEQAAAAAAADgP2RqIAdBGGorAwBEAAAAAAAA4D9kaiEQIAdBIGohByAJIA9BBGoiD0cNAAsgJ0UNAQsgDSAPQQN0aiEHIBEhDwNAIBAgBysDAEQAAAAAAADgP2RqIRAgB0EIaiEHIA9Bf2oiDw0ACwsgCLghEiAGuCEcQQAhBkEAIQ8CQAJAICQNACAIQXxxIQlBACEGIA0hB0EAIQ8DQCAGIAcrAwBEmpmZmZmZ6T9kaiAHQQhqKwMARJqZmZmZmek/ZGogB0EQaisDAESamZmZmZnpP2RqIAdBGGorAwBEmpmZmZmZ6T9kaiEGIAdBIGohByAJIA9BBGoiD0cNAAsgJ0UNAQsgDSAPQQN0aiEHA0AgBiAHKwMARJqZmZmZmek/ZGohBiAHQQhqIQcgEUF/aiIRDQALCyAcIBKjIR0gELggEqMhHAsgBrggEqMhEgJAIAUoAtBHIAtrQQRLDQAgBUHQxwBqIAtBBUEIQQgQtYCAgAAgBSgC1EchIiAFKALYRyELCyAiIAtBA3RqIgcgEjkDICAHIBw5AxggByAdOQMQIAcgDjkDCCAHIBs5AwAgBSALQQVqIgs2AthHAkAgBSgC+EQiB0UNACAFKAL8RCAHQQN0QQgQ4oCAgAALIAxBAWoiDEEIRw0AC0EAIQdBACAaQX1qIiIgGkEESRsiJ0EDdCEMICdB/////wFLDQogDEH4////B0sNCkEIISNBACEkQQAhJgJAIAxFDQAQ5YCAgABBCCEHIAxBCBDhgICAACIjRQ0LICchJgsCQCAaQQRJDQAgGUEYaiEHIBkrAwAhEiAjIQYgIiEQA0AgBkQAAAAAAAAAACASIBIgEmIiERsiDkQAAAAAAAAAACAORAAAAAAAAAAAZBsiGyAbIAdBcGorAwAiDiAOIA5iIg8bIhwgGyAcZBsiHCAcIAdBeGorAwAiGyAbIBtiIgkbIh0gHCAdZBsiHSAdIAcrAwAiHCAcIBxiIg0bIikgHSApZBtEAAAAAAAA8D8gEiARGyISRAAAAAAAAPA/IBJEAAAAAAAA8D9jGyISIBIgDiAPGyIdIBIgHWMbIhIgEiAbIAkbIhsgEiAbYxsiEiASIBwgDRsiGyASIBtjG6E5AwAgB0EIaiEHIAZBCGohBiAOIRIgEEF/aiIQDQALICIhJAsCQAJAIAwNAEEIIQhBACEnDAELEOWAgIAAIAxBCBDhgICAACIIRQ0MC0QAAAAAAAAAgCEORAAAAAAAAACAIR0CQCAaQQRJDQBBACEQIBkhBwJAAkAgGkF8aiIhRQ0AICJBAXEhKCAiQX5xIQxBACEQQQAhBgNAIAggBmoiESAZIAZqIgcrAwAgB0EIaiIPKwMAoCAHQRBqIgkrAwCgIAdBGGoiDSsDAKBEAAAAAAAA0D+iOQMAIBFBCGogDysDACAJKwMAoCANKwMAoCAHQSBqKwMAoEQAAAAAAADQP6I5AwAgBkEQaiEGIAwgEEECaiIQRw0ACyAoRQ0BIBkgBmohBwsgCCAQQQN0aiAHKwMAIAcrAwigIAcrAxCgIAcrAxigRAAAAAAAANA/ojkDAAsgIkEDcSEGAkACQAJAICFBA08NAEQAAAAAAAAAgCESQQAhEAwBCyAiQXxxIRFEAAAAAAAAAIAhEkEAIRAgCCEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgCCAQQQN0aiEHA0AgEiAHKwMAoCESIAdBCGohByAGQX9qIgYNAAsLICJBA3EhBiASICK4Ih2jIRICQAJAAkAgIUEDTw0ARAAAAAAAAACAIRtBACEQDAELICJBfHEhEUQAAAAAAAAAgCEbQQAhECAIIQcDQCAbIAcrAwAgEqEiHCAcoqAgB0EIaisDACASoSIbIBuioCAHQRBqKwMAIBKhIhsgG6KgIAdBGGorAwAgEqEiGyAboqAhGyAHQSBqIQcgESAQQQRqIhBHDQALIAZFDQELIAggEEEDdGohBwNAIBsgBysDACASoSIcIByioCEbIAdBCGohByAGQX9qIgYNAAsLIBsgHaOfIR0LAkAgJEUNACAkQQNxIQYCQAJAICRBBE8NAEQAAAAAAAAAgCEOQQAhEAwBCyAkQXxxIRFEAAAAAAAAAIAhDkEAIRAgIyEHA0AgDiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCEOIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgIyAQQQN0aiEHA0AgDiAHKwMAoCEOIAdBCGohByAGQX9qIgYNAAsLIAVBBDYCgEYgBSAaNgL8RSAFIBk2AvhFICRBASAkQQFLGyENIAVBkMUAaiAFQfjFAGoQkYCAgABEAAAAAAAAAIAhKSAFKAKURSEJRAAAAAAAAACAISoCQCAFKAKYRSIPRQ0AIA9BA3EhBgJAAkACQCAPQQRPDQBEAAAAAAAAAIAhEkEAIRAMAQsgD0F8cSERRAAAAAAAAACAIRJBACEQIAkhBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgESAQQQRqIhBHDQALIAZFDQELIAkgEEEDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgBkF/aiIGDQALCyAPQQNxIQYgEiAPuCIqoyESAkACQAJAIA9BBE8NAEQAAAAAAAAAgCEbQQAhEAwBCyAPQXxxIRFEAAAAAAAAAIAhG0EAIRAgCSEHA0AgGyAHKwMAIBKhIhwgHKKgIAdBCGorAwAgEqEiGyAboqAgB0EQaisDACASoSIbIBuioCAHQRhqKwMAIBKhIhsgG6KgIRsgB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyAJIBBBA3RqIQcDQCAbIAcrAwAgEqEiHCAcoqAhGyAHQQhqIQcgBkF/aiIGDQALCyAbICqjnyEqCyANuCErAkAgJEUNACAkQQNxIQYCQAJAAkAgJEEETw0ARAAAAAAAAACAIRJBACEQDAELICRBfHEhEUQAAAAAAAAAgCESQQAhECAjIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyAjIBBBA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsgJEEDcSEGIBIgJLgiKaMhEgJAAkACQCAkQQRPDQBEAAAAAAAAAIAhG0EAIRAMAQsgJEF8cSERRAAAAAAAAACAIRtBACEQICMhBwNAIBsgBysDACASoSIcIByioCAHQQhqKwMAIBKhIhsgG6KgIAdBEGorAwAgEqEiGyAboqAgB0EYaisDACASoSIbIBuioCEbIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgIyAQQQN0aiEHA0AgGyAHKwMAIBKhIhwgHKKgIRsgB0EIaiEHIAZBf2oiBg0ACwsgGyApo58hKQsgDiAroyESAkAgBSgC0EcgC2tBA0sNACAFQdDHAGogC0EEQQhBCBC1gICAACAFKALYRyELCyAFKALURyIuIAtBA3RqIgcgKTkDGCAHICo5AxAgByASOQMIIAcgHTkDACAFIAtBBGoiITYC2EcCQCAFKAKQRSIHRQ0AIAkgB0EDdEEIEOKAgIAACwJAICdFDQAgCCAnQQN0QQgQ4oCAgAALAkAgJkUNACAjICZBA3RBCBDigICAAAtBACEHQQAgGkF5aiIiIBpBCEkbIiNBA3QhJyAjQf////8BSw0MICdB+P///wdLDQxBACEPQQAhJkEIISQCQCAnRQ0AEOWAgIAAQQghByAnQQgQ4YCAgAAiJEUNDSAjISYLAkAgGkEISQ0AIBkrAwAhG0EAIQYgIiEQA0AgJCAGaiAZIAZqIgdBOGorAwAiEiAHQTBqKwMAIg5EAAAAAAAAAAAgGyAbIBtiIhEbIhxEAAAAAAAAAAAgHEQAAAAAAAAAAGQbIh0gHSAHQQhqKwMAIhwgHCAcYiIPGyIpIB0gKWQbIikgKSAHQRBqKwMAIh0gHSAdYiIJGyIqICkgKmQbIiogKiAHQRhqKwMAIikgKSApYiINGyIrICogK2QbIisgKyAHQSBqKwMAIiogKiAqYiIIGyIwICsgMGQbIjAgMCAHQShqKwMAIisgKyArYiIHGyIxIDAgMWQbIjAgMCAwYhsiMCAwIA4gDiAOYiILGyIxIDAgMWQbIjAgMCAwYhsiMCAwIBIgEiASYiIMGyIxIDAgMWQbIBIgDkQAAAAAAADwPyAbIBEbIhtEAAAAAAAA8D8gG0QAAAAAAADwP2MbIhsgGyAcIA8bIjAgGyAwYxsiGyAbIB0gCRsiHSAbIB1jGyIbIBsgKSANGyIdIBsgHWMbIhsgGyAqIAgbIh0gGyAdYxsiGyAbICsgBxsiHSAbIB1jGyIbIBsgG2IbIhsgGyAOIAsbIg4gGyAOYxsiDiAOIA5iGyIOIA4gEiAMGyISIA4gEmMboTkDACAGQQhqIQYgHCEbIBBBf2oiEA0ACyAiIQ8LQQAhCEEIIQ0CQCAnRQ0AEOWAgIAAICdBCBDhgICAACINRQ0OICMhCAtEAAAAAAAAAIAhDkQAAAAAAAAAgCEdAkAgGkEISQ0AIA0hBiAiIRAgGSEHA0AgBiAHKwMAIAdBCGoiESsDAKAgB0EQaisDAKAgB0EYaisDAKAgB0EgaisDAKAgB0EoaisDAKAgB0EwaisDAKAgB0E4aisDAKBEAAAAAAAAwD+iOQMAIAZBCGohBiARIQcgEEF/aiIQDQALICJBA3EhBgJAAkACQCAaQXhqIglBA08NAEQAAAAAAAAAgCESQQAhEAwBCyAiQXxxIRFEAAAAAAAAAIAhEkEAIRAgDSEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgDSAQQQN0aiEHA0AgEiAHKwMAoCESIAdBCGohByAGQX9qIgYNAAsLICJBA3EhBiASICK4Ih2jIRICQAJAAkAgCUEDTw0ARAAAAAAAAACAIRtBACEQDAELICJBfHEhEUQAAAAAAAAAgCEbQQAhECANIQcDQCAbIAcrAwAgEqEiHCAcoqAgB0EIaisDACASoSIbIBuioCAHQRBqKwMAIBKhIhsgG6KgIAdBGGorAwAgEqEiGyAboqAhGyAHQSBqIQcgESAQQQRqIhBHDQALIAZFDQELIA0gEEEDdGohBwNAIBsgBysDACASoSIcIByioCEbIAdBCGohByAGQX9qIgYNAAsLIBsgHaOfIR0LAkAgD0UNACAPQQNxIQYCQAJAIA9BBE8NAEQAAAAAAAAAgCEOQQAhEAwBCyAPQXxxIRFEAAAAAAAAAIAhDkEAIRAgJCEHA0AgDiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCEOIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgJCAQQQN0aiEHA0AgDiAHKwMAoCEOIAdBCGohByAGQX9qIgYNAAsLIAVBCDYCgEYgBSAaNgL8RSAFIBk2AvhFIA9BASAPQQFLGyEMIAVBkMUAaiAFQfjFAGoQkYCAgABEAAAAAAAAAIAhKSAFKAKURSELRAAAAAAAAACAISoCQCAFKAKYRSIJRQ0AIAlBA3EhBgJAAkACQCAJQQRPDQBEAAAAAAAAAIAhEkEAIRAMAQsgCUF8cSERRAAAAAAAAACAIRJBACEQIAshBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgESAQQQRqIhBHDQALIAZFDQELIAsgEEEDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgBkF/aiIGDQALCyAJQQNxIQYgEiAJuCIqoyESAkACQAJAIAlBBE8NAEQAAAAAAAAAgCEbQQAhEAwBCyAJQXxxIRFEAAAAAAAAAIAhG0EAIRAgCyEHA0AgGyAHKwMAIBKhIhwgHKKgIAdBCGorAwAgEqEiGyAboqAgB0EQaisDACASoSIbIBuioCAHQRhqKwMAIBKhIhsgG6KgIRsgB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyALIBBBA3RqIQcDQCAbIAcrAwAgEqEiHCAcoqAhGyAHQQhqIQcgBkF/aiIGDQALCyAbICqjnyEqCyAMuCErAkAgD0UNACAPQQNxIQYCQAJAAkAgD0EETw0ARAAAAAAAAACAIRJBACEQDAELIA9BfHEhEUQAAAAAAAAAgCESQQAhECAkIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyAkIBBBA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsgD0EDcSEGIBIgD7giKaMhEgJAAkACQCAPQQRPDQBEAAAAAAAAAIAhG0EAIRAMAQsgD0F8cSERRAAAAAAAAACAIRtBACEQICQhBwNAIBsgBysDACASoSIcIByioCAHQQhqKwMAIBKhIhsgG6KgIAdBEGorAwAgEqEiGyAboqAgB0EYaisDACASoSIbIBuioCEbIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgJCAQQQN0aiEHA0AgGyAHKwMAIBKhIhwgHKKgIRsgB0EIaiEHIAZBf2oiBg0ACwsgGyApo58hKQsgDiAroyESAkAgBSgC0EcgIWtBA0sNACAFQdDHAGogIUEEQQhBCBC1gICAACAFKALURyEuIAUoAthHISELIC4gIUEDdGoiByApOQMYIAcgKjkDECAHIBI5AwggByAdOQMAIAUgIUEEaiIyNgLYRwJAIAUoApBFIgdFDQAgCyAHQQN0QQgQ4oCAgAALAkAgCEUNACANIAhBA3RBCBDigICAAAsCQCAmRQ0AICQgJkEDdEEIEOKAgIAAC0EAIQdBACAaQXFqIjMgGkEQSRsiL0EDdCEsIC9B/////wFLDQ4gLEH4////B0sNDkEIIS1BACEPQQAhNAJAICxFDQAQ5YCAgABBCCEHICxBCBDhgICAACItRQ0PIC8hNAsCQCAaQRBJDQAgGSsDACE1QQAhBiAzIRADQCAtIAZqIBkgBmoiB0H4AGorAwAiEiAHQfAAaisDACIOIAdB6ABqKwMAIhsgB0HgAGorAwAiHCAHQdgAaisDACIdIAdB0ABqKwMAIikgB0HIAGorAwAiKiAHQcAAaisDACIrIAdBOGorAwAiMCAHQTBqKwMAIjFEAAAAAAAAAAAgNSA1IDViIhEbIjZEAAAAAAAAAAAgNkQAAAAAAAAAAGQbIjcgNyAHQQhqKwMAIjYgNiA2YiIPGyI4IDcgOGQbIjggOCAHQRBqKwMAIjcgNyA3YiIJGyI5IDggOWQbIjkgOSAHQRhqKwMAIjggOCA4YiINGyI6IDkgOmQbIjogOiAHQSBqKwMAIjkgOSA5YiIIGyI7IDogO2QbIjsgOyAHQShqKwMAIjogOiA6YiIHGyI8IDsgPGQbIjsgOyA7YhsiOyA7IDEgMSAxYiILGyI8IDsgPGQbIjsgOyA7YhsiOyA7IDAgMCAwYiIMGyI8IDsgPGQbIjsgOyA7YhsiOyA7ICsgKyArYiIkGyI8IDsgPGQbIjsgOyA7YhsiOyA7ICogKiAqYiInGyI8IDsgPGQbIjsgOyA7YhsiOyA7ICkgKSApYiIiGyI8IDsgPGQbIjsgOyA7YhsiOyA7IB0gHSAdYiIjGyI8IDsgPGQbIjsgOyA7YhsiOyA7IBwgHCAcYiImGyI8IDsgPGQbIjsgOyA7YhsiOyA7IBsgGyAbYiIhGyI8IDsgPGQbIjsgOyA7YhsiOyA7IA4gDiAOYiIoGyI8IDsgPGQbIjsgOyA7YhsiOyA7IBIgEiASYiIlGyI8IDsgPGQbIBIgDiAbIBwgHSApICogKyAwIDFEAAAAAAAA8D8gNSARGyI1RAAAAAAAAPA/IDVEAAAAAAAA8D9jGyI1IDUgNiAPGyI7IDUgO2MbIjUgNSA3IAkbIjcgNSA3YxsiNSA1IDggDRsiNyA1IDdjGyI1IDUgOSAIGyI3IDUgN2MbIjUgNSA6IAcbIjcgNSA3YxsiNSA1IDViGyI1IDUgMSALGyIxIDUgMWMbIjEgMSAxYhsiMSAxIDAgDBsiMCAxIDBjGyIwIDAgMGIbIjAgMCArICQbIisgMCArYxsiKyArICtiGyIrICsgKiAnGyIqICsgKmMbIiogKiAqYhsiKiAqICkgIhsiKSAqICljGyIpICkgKWIbIikgKSAdICMbIh0gKSAdYxsiHSAdIB1iGyIdIB0gHCAmGyIcIB0gHGMbIhwgHCAcYhsiHCAcIBsgIRsiGyAcIBtjGyIbIBsgG2IbIhsgGyAOICgbIg4gGyAOYxsiDiAOIA5iGyIOIA4gEiAlGyISIA4gEmMboTkDACAGQQhqIQYgNiE1IBBBf2oiEA0ACyAzIQ8LAkACQCAsDQBBCCENQQAhLwwBCxDlgICAACAsQQgQ4YCAgAAiDUUNEAtEAAAAAAAAAIAhDkQAAAAAAAAAgCEdAkAgGkEQSQ0AIA0hBiAzIRAgGSEHA0AgBiAHKwMAIAdBCGoiESsDAKAgB0EQaisDAKAgB0EYaisDAKAgB0EgaisDAKAgB0EoaisDAKAgB0EwaisDAKAgB0E4aisDAKAgB0HAAGorAwCgIAdByABqKwMAoCAHQdAAaisDAKAgB0HYAGorAwCgIAdB4ABqKwMAoCAHQegAaisDAKAgB0HwAGorAwCgIAdB+ABqKwMAoEQAAAAAAACwP6I5AwAgBkEIaiEGIBEhByAQQX9qIhANAAsgM0EDcSEGAkACQAJAIBpBcGoiCUEDTw0ARAAAAAAAAACAIRJBACEQDAELIDNBfHEhEUQAAAAAAAAAgCESQQAhECANIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyANIBBBA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsgM0EDcSEGIBIgM7giHaMhEgJAAkACQCAJQQNPDQBEAAAAAAAAAIAhG0EAIRAMAQsgM0F8cSERRAAAAAAAAACAIRtBACEQIA0hBwNAIBsgBysDACASoSIcIByioCAHQQhqKwMAIBKhIhsgG6KgIAdBEGorAwAgEqEiGyAboqAgB0EYaisDACASoSIbIBuioCEbIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgDSAQQQN0aiEHA0AgGyAHKwMAIBKhIhwgHKKgIRsgB0EIaiEHIAZBf2oiBg0ACwsgGyAdo58hHQsCQCAPRQ0AIA9BA3EhBgJAAkAgD0EETw0ARAAAAAAAAACAIQ5BACEQDAELIA9BfHEhEUQAAAAAAAAAgCEOQQAhECAtIQcDQCAOIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIQ4gB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyAtIBBBA3RqIQcDQCAOIAcrAwCgIQ4gB0EIaiEHIAZBf2oiBg0ACwsgBUEQNgKARiAFIBo2AvxFIAUgGTYC+EUgD0EBIA9BAUsbIQggBUGQxQBqIAVB+MUAahCRgICAAEQAAAAAAAAAgCEpRAAAAAAAAACAISoCQCAFKAKYRSIJRQ0AIAUoApRFIQsgCUEDcSEGAkACQAJAIAlBBE8NAEQAAAAAAAAAgCESQQAhEAwBCyAJQXxxIRFEAAAAAAAAAIAhEkEAIRAgCyEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgCyAQQQN0aiEHA0AgEiAHKwMAoCESIAdBCGohByAGQX9qIgYNAAsLIAlBA3EhBiASIAm4IiqjIRICQAJAAkAgCUEETw0ARAAAAAAAAACAIRtBACEQDAELIAlBfHEhEUQAAAAAAAAAgCEbQQAhECALIQcDQCAbIAcrAwAgEqEiHCAcoqAgB0EIaisDACASoSIbIBuioCAHQRBqKwMAIBKhIhsgG6KgIAdBGGorAwAgEqEiGyAboqAhGyAHQSBqIQcgESAQQQRqIhBHDQALIAZFDQELIAsgEEEDdGohBwNAIBsgBysDACASoSIcIByioCEbIAdBCGohByAGQX9qIgYNAAsLIBsgKqOfISoLIAi4ISsCQCAPRQ0AIA9BA3EhBgJAAkACQCAPQQRPDQBEAAAAAAAAAIAhEkEAIRAMAQsgD0F8cSERRAAAAAAAAACAIRJBACEQIC0hBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgESAQQQRqIhBHDQALIAZFDQELIC0gEEEDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgBkF/aiIGDQALCyAPQQNxIQYgEiAPuCIpoyESAkACQAJAIA9BBE8NAEQAAAAAAAAAgCEbQQAhEAwBCyAPQXxxIRFEAAAAAAAAAIAhG0EAIRAgLSEHA0AgGyAHKwMAIBKhIhwgHKKgIAdBCGorAwAgEqEiGyAboqAgB0EQaisDACASoSIbIBuioCAHQRhqKwMAIBKhIhsgG6KgIRsgB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyAtIBBBA3RqIQcDQCAbIAcrAwAgEqEiHCAcoqAhGyAHQQhqIQcgBkF/aiIGDQALCyAbICmjnyEpCyAOICujIRICQCAFKALQRyAya0EDSw0AIAVB0McAaiAyQQRBCEEIELWAgIAAIAUoAtRHIS4gBSgC2EchMgsgLiAyQQN0aiIHICk5AxggByAqOQMQIAcgEjkDCCAHIB05AwAgBSAyQQRqIj02AthHAkAgBSgCkEUiB0UNACAFKAKURSAHQQN0QQgQ4oCAgAALAkAgL0UNACANIC9BA3RBCBDigICAAAsCQCA0RQ0AIC0gNEEDdEEIEOKAgIAAC0EAIQdBACAaQWFqIj4gGkEgSRsiP0EDdCFAID9B/////wFLDRAgQEH4////B0sNEEEIIUFBACEPQQAhQgJAIEBFDQAQ5YCAgABBCCEHIEBBCBDhgICAACJBRQ0RID8hQgsCQCAaQSBJDQAgQSEGID4hECAZIQcDQCAGIAdB+AFqKwMAIhIgB0HwAWorAwAiDiAHQegBaisDACIbIAdB4AFqKwMAIhwgB0HYAWorAwAiHSAHQdABaisDACIpIAdByAFqKwMAIiogB0HAAWorAwAiKyAHQbgBaisDACIwIAdBsAFqKwMAIjEgB0GoAWorAwAiNSAHQaABaisDACI2IAdBmAFqKwMAIjcgB0GQAWorAwAiOCAHQYgBaisDACI5IAdBgAFqKwMAIjogB0H4AGorAwAiOyAHQfAAaisDACI8IAdB6ABqKwMAIkMgB0HgAGorAwAiRCAHQdgAaisDACJFIAdB0ABqKwMAIkYgB0HIAGorAwAiRyAHQcAAaisDACJIIAdBOGorAwAiSSAHQTBqKwMAIkpEAAAAAAAAAAAgBysDACJLIEsgS2IiERsiTEQAAAAAAAAAACBMRAAAAAAAAAAAZBsiTSBNIAdBCGoiDysDACJMIEwgTGIiCRsiTiBNIE5kGyJOIE4gB0EQaisDACJNIE0gTWIiDRsiTyBOIE9kGyJPIE8gB0EYaisDACJOIE4gTmIiCBsiUCBPIFBkGyJQIFAgB0EgaisDACJPIE8gT2IiCxsiUSBQIFFkGyJRIFEgB0EoaisDACJQIFAgUGIiBxsiUiBRIFJkGyJRIFEgUWIbIlEgUSBKIEogSmIiDBsiUiBRIFJkGyJRIFEgUWIbIlEgUSBJIEkgSWIiJBsiUiBRIFJkGyJRIFEgUWIbIlEgUSBIIEggSGIiJxsiUiBRIFJkGyJRIFEgUWIbIlEgUSBHIEcgR2IiIhsiUiBRIFJkGyJRIFEgUWIbIlEgUSBGIEYgRmIiIxsiUiBRIFJkGyJRIFEgUWIbIlEgUSBFIEUgRWIiJhsiUiBRIFJkGyJRIFEgUWIbIlEgUSBEIEQgRGIiIRsiUiBRIFJkGyJRIFEgUWIbIlEgUSBDIEMgQ2IiKBsiUiBRIFJkGyJRIFEgUWIbIlEgUSA8IDwgPGIiJRsiUiBRIFJkGyJRIFEgUWIbIlEgUSA7IDsgO2IiLRsiUiBRIFJkGyJRIFEgUWIbIlEgUSA6IDogOmIiLBsiUiBRIFJkGyJRIFEgUWIbIlEgUSA5IDkgOWIiLhsiUiBRIFJkGyJRIFEgUWIbIlEgUSA4IDggOGIiLxsiUiBRIFJkGyJRIFEgUWIbIlEgUSA3IDcgN2IiMxsiUiBRIFJkGyJRIFEgUWIbIlEgUSA2IDYgNmIiMhsiUiBRIFJkGyJRIFEgUWIbIlEgUSA1IDUgNWIiNBsiUiBRIFJkGyJRIFEgUWIbIlEgUSAxIDEgMWIiUxsiUiBRIFJkGyJRIFEgUWIbIlEgUSAwIDAgMGIiVBsiUiBRIFJkGyJRIFEgUWIbIlEgUSArICsgK2IiVRsiUiBRIFJkGyJRIFEgUWIbIlEgUSAqICogKmIiVhsiUiBRIFJkGyJRIFEgUWIbIlEgUSApICkgKWIiVxsiUiBRIFJkGyJRIFEgUWIbIlEgUSAdIB0gHWIiWBsiUiBRIFJkGyJRIFEgUWIbIlEgUSAcIBwgHGIiWRsiUiBRIFJkGyJRIFEgUWIbIlEgUSAbIBsgG2IiWhsiUiBRIFJkGyJRIFEgUWIbIlEgUSAOIA4gDmIiWxsiUiBRIFJkGyJRIFEgUWIbIlEgUSASIBIgEmIiXBsiUiBRIFJkGyASIA4gGyAcIB0gKSAqICsgMCAxIDUgNiA3IDggOSA6IDsgPCBDIEQgRSBGIEcgSCBJIEpEAAAAAAAA8D8gSyARGyJLRAAAAAAAAPA/IEtEAAAAAAAA8D9jGyJLIEsgTCAJGyJMIEsgTGMbIksgSyBNIA0bIkwgSyBMYxsiSyBLIE4gCBsiTCBLIExjGyJLIEsgTyALGyJMIEsgTGMbIksgSyBQIAcbIkwgSyBMYxsiSyBLIEtiGyJLIEsgSiAMGyJKIEsgSmMbIkogSiBKYhsiSiBKIEkgJBsiSSBKIEljGyJJIEkgSWIbIkkgSSBIICcbIkggSSBIYxsiSCBIIEhiGyJIIEggRyAiGyJHIEggR2MbIkcgRyBHYhsiRyBHIEYgIxsiRiBHIEZjGyJGIEYgRmIbIkYgRiBFICYbIkUgRiBFYxsiRSBFIEViGyJFIEUgRCAhGyJEIEUgRGMbIkQgRCBEYhsiRCBEIEMgKBsiQyBEIENjGyJDIEMgQ2IbIkMgQyA8ICUbIjwgQyA8YxsiPCA8IDxiGyI8IDwgOyAtGyI7IDwgO2MbIjsgOyA7YhsiOyA7IDogLBsiOiA7IDpjGyI6IDogOmIbIjogOiA5IC4bIjkgOiA5YxsiOSA5IDliGyI5IDkgOCAvGyI4IDkgOGMbIjggOCA4YhsiOCA4IDcgMxsiNyA4IDdjGyI3IDcgN2IbIjcgNyA2IDIbIjYgNyA2YxsiNiA2IDZiGyI2IDYgNSA0GyI1IDYgNWMbIjUgNSA1YhsiNSA1IDEgUxsiMSA1IDFjGyIxIDEgMWIbIjEgMSAwIFQbIjAgMSAwYxsiMCAwIDBiGyIwIDAgKyBVGyIrIDAgK2MbIisgKyArYhsiKyArICogVhsiKiArICpjGyIqICogKmIbIiogKiApIFcbIikgKiApYxsiKSApICliGyIpICkgHSBYGyIdICkgHWMbIh0gHSAdYhsiHSAdIBwgWRsiHCAdIBxjGyIcIBwgHGIbIhwgHCAbIFobIhsgHCAbYxsiGyAbIBtiGyIbIBsgDiBbGyIOIBsgDmMbIg4gDiAOYhsiDiAOIBIgXBsiEiAOIBJjG6E5AwAgBkEIaiEGIA8hByAQQX9qIhANAAsgPiEPCwJAAkAgQA0AQQghDUEAIT8MAQsQ5YCAgAAgQEEIEOGAgIAAIg1FDRILRAAAAAAAAACAIQ5EAAAAAAAAAIAhHQJAIBpBIEkNACANIQYgPiEQIBkhBwNAIAYgBysDACAHQQhqIhErAwCgIAdBEGorAwCgIAdBGGorAwCgIAdBIGorAwCgIAdBKGorAwCgIAdBMGorAwCgIAdBOGorAwCgIAdBwABqKwMAoCAHQcgAaisDAKAgB0HQAGorAwCgIAdB2ABqKwMAoCAHQeAAaisDAKAgB0HoAGorAwCgIAdB8ABqKwMAoCAHQfgAaisDAKAgB0GAAWorAwCgIAdBiAFqKwMAoCAHQZABaisDAKAgB0GYAWorAwCgIAdBoAFqKwMAoCAHQagBaisDAKAgB0GwAWorAwCgIAdBuAFqKwMAoCAHQcABaisDAKAgB0HIAWorAwCgIAdB0AFqKwMAoCAHQdgBaisDAKAgB0HgAWorAwCgIAdB6AFqKwMAoCAHQfABaisDAKAgB0H4AWorAwCgRAAAAAAAAKA/ojkDACAGQQhqIQYgESEHIBBBf2oiEA0ACyA+QQNxIQYCQAJAAkAgGkFgaiIJQQNPDQBEAAAAAAAAAIAhEkEAIRAMAQsgPkF8cSERRAAAAAAAAACAIRJBACEQIA0hBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgESAQQQRqIhBHDQALIAZFDQELIA0gEEEDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgBkF/aiIGDQALCyA+QQNxIQYgEiA+uCIdoyESAkACQAJAIAlBA08NAEQAAAAAAAAAgCEbQQAhEAwBCyA+QXxxIRFEAAAAAAAAAIAhG0EAIRAgDSEHA0AgGyAHKwMAIBKhIhwgHKKgIAdBCGorAwAgEqEiGyAboqAgB0EQaisDACASoSIbIBuioCAHQRhqKwMAIBKhIhsgG6KgIRsgB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyANIBBBA3RqIQcDQCAbIAcrAwAgEqEiHCAcoqAhGyAHQQhqIQcgBkF/aiIGDQALCyAbIB2jnyEdCwJAIA9FDQAgD0EDcSEGAkACQCAPQQRPDQBEAAAAAAAAAIAhDkEAIRAMAQsgD0F8cSERRAAAAAAAAACAIQ5BACEQIEEhBwNAIA4gBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhDiAHQSBqIQcgESAQQQRqIhBHDQALIAZFDQELIEEgEEEDdGohBwNAIA4gBysDAKAhDiAHQQhqIQcgBkF/aiIGDQALCyAFQSA2AoBGIAUgGjYC/EUgBSAZNgL4RSAPQQEgD0EBSxshCyAFQZDFAGogBUH4xQBqEJGAgIAARAAAAAAAAACAISkgBSgClEUhCEQAAAAAAAAAgCEqAkAgBSgCmEUiCUUNACAJQQNxIQYCQAJAAkAgCUEETw0ARAAAAAAAAACAIRJBACEQDAELIAlBfHEhEUQAAAAAAAAAgCESQQAhECAIIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIBEgEEEEaiIQRw0ACyAGRQ0BCyAIIBBBA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsgCUEDcSEGIBIgCbgiKqMhEgJAAkACQCAJQQRPDQBEAAAAAAAAAIAhG0EAIRAMAQsgCUF8cSERRAAAAAAAAACAIRtBACEQIAghBwNAIBsgBysDACASoSIcIByioCAHQQhqKwMAIBKhIhsgG6KgIAdBEGorAwAgEqEiGyAboqAgB0EYaisDACASoSIbIBuioCEbIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgCCAQQQN0aiEHA0AgGyAHKwMAIBKhIhwgHKKgIRsgB0EIaiEHIAZBf2oiBg0ACwsgGyAqo58hKgsgC7ghKwJAIA9FDQAgD0EDcSEGAkACQAJAIA9BBE8NAEQAAAAAAAAAgCESQQAhEAwBCyAPQXxxIRFEAAAAAAAAAIAhEkEAIRAgQSEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgQSAQQQN0aiEHA0AgEiAHKwMAoCESIAdBCGohByAGQX9qIgYNAAsLIA9BA3EhBiASIA+4IimjIRICQAJAAkAgD0EETw0ARAAAAAAAAACAIRtBACEQDAELIA9BfHEhEUQAAAAAAAAAgCEbQQAhECBBIQcDQCAbIAcrAwAgEqEiHCAcoqAgB0EIaisDACASoSIbIBuioCAHQRBqKwMAIBKhIhsgG6KgIAdBGGorAwAgEqEiGyAboqAhGyAHQSBqIQcgESAQQQRqIhBHDQALIAZFDQELIEEgEEEDdGohBwNAIBsgBysDACASoSIcIByioCEbIAdBCGohByAGQX9qIgYNAAsLIBsgKaOfISkLIA4gK6MhEgJAIAUoAtBHID1rQQNLDQAgBUHQxwBqID1BBEEIQQgQtYCAgAAgBSgC2EchPQsgBSgC1EcgPUEDdGoiByApOQMYIAcgKjkDECAHIBI5AwggByAdOQMAIAUgPUEEajYC2EcCQCAFKAKQRSIHRQ0AIAggB0EDdEEIEOKAgIAACwJAID9FDQAgDSA/QQN0QQgQ4oCAgAALAkAgQkUNACBBIEJBA3RBCBDigICAAAsgBSAFKALYRzYC4CIgBSAFKQLQRzcD2CJBACEJIAVBADYCyEcgBUKAgICAgAE3AsBHIAUoAtwhIiRBAnQhGiAURAAAAAAAAMA/op78AyERIAVBsAtqIQ9EAAAAAAAAAAAhKSAFKALYISEMRAAAAAAAAAAAIQ5EAAAAAAAAAAAhG0EAIQ0CQCAkRQ0AQQAhDSAaIRAgDCEHQQAhCEEAIQsDQCAHKAIAIgZB5AJPDRYCQCAPIAZBAnQiBmooAgAgEU8NACALQQFqIQsgEyAGaigCACIGIA1qIQ0gCCAGQQFLaiEICyAHQQRqIQcgEEF8aiIQDQALIAu3IQ4gCLghGwtEAAAAAAAA8D8hHQJAIBFFDQAgBCARQX9qIghNDRNBACEGQQAhEAJAAkAgCEUNACARQQFxIQsgEUF+cSEJQQAhBiADIQdBACEQA0AgB0EIaisDAEQAAAAAAAAUQBC5gYCAACESIAYgBysDAEQAAAAAAAAUQBC5gYCAAEQAAAAAAAAAAGFqIBJEAAAAAAAAAABhaiEGIAdBEGohByAJIBBBAmoiEEcNAAsgC0UNAQsgBiADIBBBA3RqKwMARAAAAAAAABRAELmBgIAARAAAAAAAAAAAYWohBgtBACEJQQAhEAJAAkAgCEUNACARQQFxIQsgEUF+cSEIQQAhCSADIQdBACEQA0AgB0EIaisDAEQAAAAAAAAkQBC5gYCAACESIAkgBysDAEQAAAAAAAAkQBC5gYCAAEQAAAAAAAAAAGFqIBJEAAAAAAAAAABhaiEJIAdBEGohByAIIBBBAmoiEEcNAAsgC0UNAQsgCSADIBBBA3RqKwMARAAAAAAAACRAELmBgIAARAAAAAAAAAAAYWohCQsgBrggEbgiHaMhKQsgBCARSQ0TIAm4IB2jISogDSARa7ggBCARa7ijISsgDiAkuCIcoyEwIBsgHKMhMUEAIQ1EAAAAAAAAAIAhEkEAIQYCQCARRQ0AIBFBA3EhBgJAAkACQCARQX9qIghBA08NAEQAAAAAAAAAgCESQQAhEAwBCyARQXxxIQlEAAAAAAAAAIAhEkEAIRAgAyEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByAJIBBBBGoiEEcNAAsgBkUNAQsgAyAQQQN0aiEHA0AgEiAHKwMAoCESIAdBCGohByAGQX9qIgYNAAsLIBFBA3EhBiASIBG4IjWjIRICQAJAAkAgCEEDTw0ARAAAAAAAAACAIQ5BACEQDAELIBFBfHEhCUQAAAAAAAAAgCEOQQAhECADIQcDQCAOIAcrAwAgEqEiGyAboqAgB0EIaisDACASoSIOIA6ioCAHQRBqKwMAIBKhIg4gDqKgIAdBGGorAwAgEqEiDiAOoqAhDiAHQSBqIQcgCSAQQQRqIhBHDQALIAZFDQELIAMgEEEDdGohBwNAIA4gBysDACASoSIbIBuioCEOIAdBCGohByAGQX9qIgYNAAsLIBFBA3EhEEEAIQZBACEJAkACQCAIQQNJDQAgEUF8cSERQQAhBiADIQdBACEJA0AgBiAHKwMARAAAAAAAAFlAY2ogB0EIaisDAEQAAAAAAABZQGNqIAdBEGorAwBEAAAAAAAAWUBjaiAHQRhqKwMARAAAAAAAAFlAY2ohBiAHQSBqIQcgESAJQQRqIglHDQALIBBFDQELIAMgCUEDdGohBwNAIAYgBysDAEQAAAAAAABZQGNqIQYgB0EIaiEHIBBBf2oiEA0ACwsgDiA1o58hEgsgBUHAxwBqQQBBB0EIQQgQtYCAgAAgBSgCxEciIiAFKALIRyIQQQN0aiIHIAa4IB2jOQMwIAcgEjkDKCAHICo5AyAgByApOQMYIAcgKzkDECAHIDE5AwggByAwOQMAIAUgEEEHaiILNgLIRyAURAAAAAAAANA/op78AyERRAAAAAAAAAAAISlEAAAAAAAAAAAhKkQAAAAAAAAAACErAkAgJEUNAEEAIQ0gGiEQIAwhB0EAIQlBACEIA0AgBygCACIGQeMCSw0WAkAgDyAGQQJ0IgZqKAIAIBFPDQAgCEEBaiEIIBMgBmooAgAiBiANaiENIAkgBkEBS2ohCQsgB0EEaiEHIBBBfGoiEA0ACyAItyEqIAm4ISsLAkACQCARDQBBACEGRAAAAAAAAPA/IR0MAQsgBCARQX9qIghNDRYCQAJAAkAgCA0AQQAhEEEAIQYMAQsgEUEBcSEnIBFBfnEhCUEAIRAgAyEHQQAhBgNAIAdBCGorAwBEAAAAAAAAFEAQuYGAgAAhEiAQIAcrAwBEAAAAAAAAFEAQuYGAgABEAAAAAAAAAABhaiASRAAAAAAAAAAAYWohECAHQRBqIQcgCSAGQQJqIgZHDQALICdFDQELIBAgAyAGQQN0aisDAEQAAAAAAAAUQBC5gYCAAEQAAAAAAAAAAGFqIRALAkACQAJAIAgNAEEAIQZBACEJDAELIBFBAXEhJyARQX5xIQhBACEGIAMhB0EAIQkDQCAHQQhqKwMARAAAAAAAACRAELmBgIAAIRIgBiAHKwMARAAAAAAAACRAELmBgIAARAAAAAAAAAAAYWogEkQAAAAAAAAAAGFqIQYgB0EQaiEHIAggCUECaiIJRw0ACyAnRQ0BCyAGIAMgCUEDdGorAwBEAAAAAAAAJEAQuYGAgABEAAAAAAAAAABhaiEGCyAQuCARuCIdoyEpCyAEIBFJDRMgBrghMCAEIBFruCExIA0gEWu4ITUCQAJAIBENAEEAIQZEAAAAAAAAAIAhEgwBCyARQQNxIQYCQAJAAkAgEUF/aiINQQNPDQBEAAAAAAAAAIAhEkEAIRAMAQsgEUF8cSEJRAAAAAAAAACAIRJBACEQIAMhBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgCSAQQQRqIhBHDQALIAZFDQELIAMgEEEDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgBkF/aiIGDQALCyARQQNxIQYgEiARuCI2oyESAkACQAJAIA1BA08NAEQAAAAAAAAAgCEOQQAhEAwBCyARQXxxIQlEAAAAAAAAAIAhDkEAIRAgAyEHA0AgDiAHKwMAIBKhIhsgG6KgIAdBCGorAwAgEqEiDiAOoqAgB0EQaisDACASoSIOIA6ioCAHQRhqKwMAIBKhIg4gDqKgIQ4gB0EgaiEHIAkgEEEEaiIQRw0ACyAGRQ0BCyADIBBBA3RqIQcDQCAOIAcrAwAgEqEiGyAboqAhDiAHQQhqIQcgBkF/aiIGDQALCyARQQNxIRBBACEGQQAhCQJAAkAgDUEDSQ0AIBFBfHEhEUEAIQYgAyEHQQAhCQNAIAYgBysDAEQAAAAAAABZQGNqIAdBCGorAwBEAAAAAAAAWUBjaiAHQRBqKwMARAAAAAAAAFlAY2ogB0EYaisDAEQAAAAAAABZQGNqIQYgB0EgaiEHIBEgCUEEaiIJRw0ACyAQRQ0BCyADIAlBA3RqIQcDQCAGIAcrAwBEAAAAAAAAWUBjaiEGIAdBCGohByAQQX9qIhANAAsLIA4gNqOfIRILIDAgHaMhDiA1IDGjIRsgKiAcoyEqICsgHKMhKyAGuCAdoyEdAkAgBSgCwEcgC2tBBksNACAFQcDHAGogC0EHQQhBCBC1gICAACAFKALERyEiIAUoAshHIQsLICIgC0EDdGoiByAdOQMwIAcgEjkDKCAHIA45AyAgByApOQMYIAcgGzkDECAHICs5AwggByAqOQMAIAUgC0EHaiInNgLIRyAURAAAAAAAAOA/op78AyERQQAhCUQAAAAAAAAAACEpRAAAAAAAAAAAISpEAAAAAAAAAAAhK0EAIQ0CQCAkRQ0AQQAhDSAaIRAgDCEHQQAhCEEAIQsDQCAHKAIAIgZB4wJLDRYCQCAPIAZBAnQiBmooAgAgEU8NACALQQFqIQsgEyAGaigCACIGIA1qIQ0gCCAGQQFLaiEICyAHQQRqIQcgEEF8aiIQDQALIAu3ISogCLghKwsCQAJAIBENAEQAAAAAAADwPyEdDAELIAQgEUF/aiIITQ0XAkACQAJAIAgNAEEAIQZBACEQDAELIBFBAXEhCyARQX5xIQlBACEGIAMhB0EAIRADQCAHQQhqKwMARAAAAAAAABRAELmBgIAAIRIgBiAHKwMARAAAAAAAABRAELmBgIAARAAAAAAAAAAAYWogEkQAAAAAAAAAAGFqIQYgB0EQaiEHIAkgEEECaiIQRw0ACyALRQ0BCyAGIAMgEEEDdGorAwBEAAAAAAAAFEAQuYGAgABEAAAAAAAAAABhaiEGCwJAAkACQCAIDQBBACEJQQAhEAwBCyARQQFxIQsgEUF+cSEIQQAhCSADIQdBACEQA0AgB0EIaisDAEQAAAAAAAAkQBC5gYCAACESIAkgBysDAEQAAAAAAAAkQBC5gYCAAEQAAAAAAAAAAGFqIBJEAAAAAAAAAABhaiEJIAdBEGohByAIIBBBAmoiEEcNAAsgC0UNAQsgCSADIBBBA3RqKwMARAAAAAAAACRAELmBgIAARAAAAAAAAAAAYWohCQsgBrggEbgiHaMhKQsgBCARSQ0TIAm4ITAgBCARa7ghMSANIBFruCE1AkACQCARDQBBACEGRAAAAAAAAACAIRIMAQsgEUEDcSEGAkACQAJAIBFBf2oiDUEDTw0ARAAAAAAAAACAIRJBACEQDAELIBFBfHEhCUQAAAAAAAAAgCESQQAhECADIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIAkgEEEEaiIQRw0ACyAGRQ0BCyADIBBBA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsgEUEDcSEGIBIgEbgiNqMhEgJAAkACQCANQQNPDQBEAAAAAAAAAIAhDkEAIRAMAQsgEUF8cSEJRAAAAAAAAACAIQ5BACEQIAMhBwNAIA4gBysDACASoSIbIBuioCAHQQhqKwMAIBKhIg4gDqKgIAdBEGorAwAgEqEiDiAOoqAgB0EYaisDACASoSIOIA6ioCEOIAdBIGohByAJIBBBBGoiEEcNAAsgBkUNAQsgAyAQQQN0aiEHA0AgDiAHKwMAIBKhIhsgG6KgIQ4gB0EIaiEHIAZBf2oiBg0ACwsgEUEDcSEQQQAhBkEAIQkCQAJAIA1BA0kNACARQXxxIRFBACEGIAMhB0EAIQkDQCAGIAcrAwBEAAAAAAAAWUBjaiAHQQhqKwMARAAAAAAAAFlAY2ogB0EQaisDAEQAAAAAAABZQGNqIAdBGGorAwBEAAAAAAAAWUBjaiEGIAdBIGohByARIAlBBGoiCUcNAAsgEEUNAQsgAyAJQQN0aiEHA0AgBiAHKwMARAAAAAAAAFlAY2ohBiAHQQhqIQcgEEF/aiIQDQALCyAOIDajnyESCyAwIB2jIQ4gNSAxoyEbICogHKMhKiArIByjISsgBrggHaMhHQJAIAUoAsBHICdrQQZLDQAgBUHAxwBqICdBB0EIQQgQtYCAgAAgBSgCxEchIiAFKALIRyEnCyAiICdBA3RqIgcgHTkDMCAHIBI5AyggByAOOQMgIAcgKTkDGCAHIBs5AxAgByArOQMIIAcgKjkDACAFICdBB2oiCzYCyEcgFEQAAAAAAADoP6Ke/AMhEUEAIRBEAAAAAAAAAAAhKUQAAAAAAAAAACEqRAAAAAAAAAAAIStBACENAkAgJEUNAEEAIQ1BACEJQQAhCANAIAwoAgAiBkHjAksNFgJAIA8gBkECdCIHaigCACARTw0AIAhBAWohCCATIAdqKAIAIgcgDWohDSAJIAdBAUtqIQkLIAxBBGohDCAaQXxqIhoNAAsgCLchKiAJuCErCwJAAkAgEQ0ARAAAAAAAAPA/IR0MAQsgBCARQX9qIghNDRgCQAJAAkAgCA0AQQAhBkEAIRAMAQsgEUEBcSEMIBFBfnEhCUEAIQYgAyEHQQAhEANAIAdBCGorAwBEAAAAAAAAFEAQuYGAgAAhEiAGIAcrAwBEAAAAAAAAFEAQuYGAgABEAAAAAAAAAABhaiASRAAAAAAAAAAAYWohBiAHQRBqIQcgCSAQQQJqIhBHDQALIAxFDQELIAYgAyAQQQN0aisDAEQAAAAAAAAUQBC5gYCAAEQAAAAAAAAAAGFqIQYLAkACQAJAIAgNAEEAIRBBACEJDAELIBFBAXEhDCARQX5xIQhBACEQIAMhB0EAIQkDQCAHQQhqKwMARAAAAAAAACRAELmBgIAAIRIgECAHKwMARAAAAAAAACRAELmBgIAARAAAAAAAAAAAYWogEkQAAAAAAAAAAGFqIRAgB0EQaiEHIAggCUECaiIJRw0ACyAMRQ0BCyAQIAMgCUEDdGorAwBEAAAAAAAAJEAQuYGAgABEAAAAAAAAAABhaiEQCyAGuCARuCIdoyEpCyAEIBFJDRMgELghMCAEIBFruCExIA0gEWu4ITUCQAJAIBENAEEAIQZEAAAAAAAAAIAhEgwBCyARQQNxIQYCQAJAAkAgEUF/aiINQQNPDQBEAAAAAAAAAIAhEkEAIRAMAQsgEUF8cSEJRAAAAAAAAACAIRJBACEQIAMhBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgCSAQQQRqIhBHDQALIAZFDQELIAMgEEEDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgBkF/aiIGDQALCyARQQNxIQYgEiARuCI2oyESAkACQAJAIA1BA08NAEQAAAAAAAAAgCEOQQAhEAwBCyARQXxxIQlEAAAAAAAAAIAhDkEAIRAgAyEHA0AgDiAHKwMAIBKhIhsgG6KgIAdBCGorAwAgEqEiDiAOoqAgB0EQaisDACASoSIOIA6ioCAHQRhqKwMAIBKhIg4gDqKgIQ4gB0EgaiEHIAkgEEEEaiIQRw0ACyAGRQ0BCyADIBBBA3RqIQcDQCAOIAcrAwAgEqEiGyAboqAhDiAHQQhqIQcgBkF/aiIGDQALCyARQQNxIRBBACEGQQAhCQJAAkAgDUEDSQ0AIBFBfHEhEUEAIQYgAyEHQQAhCQNAIAYgBysDAEQAAAAAAABZQGNqIAdBCGorAwBEAAAAAAAAWUBjaiAHQRBqKwMARAAAAAAAAFlAY2ogB0EYaisDAEQAAAAAAABZQGNqIQYgB0EgaiEHIBEgCUEEaiIJRw0ACyAQRQ0BCyADIAlBA3RqIQcDQCAGIAcrAwBEAAAAAAAAWUBjaiEGIAdBCGohByAQQX9qIhANAAsLIA4gNqOfIRILIDAgHaMhDiA1IDGjIRsgKiAcoyEqICsgHKMhHCAGuCAdoyEdAkAgBSgCwEcgC2tBBksNACAFQcDHAGogC0EHQQhBCBC1gICAACAFKALIRyELCyAFKALERyItIAtBA3RqIgcgHTkDMCAHIBI5AyggByAOOQMgIAcgKTkDGCAHIBs5AxAgByAcOQMIIAcgKjkDACAFIAtBB2oiIjYCyEcgBUKQgICAgAQ3AohFIAVCgICAgIABNwKARSAEQQN0ISUgBUH4xQBqQQhqISEgBUH4xABqQQhqISZBACEnDBgLIAcgB0GwjcCAABCdgYCAAAALIAhBAWogB0HAjcCAABCdgYCAAAALIAcgB0GsmMCAABCdgYCAAAALIAcgB0GwjcCAABCdgYCAAAALIAhBAWogB0HAjcCAABCdgYCAAAALIAcgB0GwjcCAABCdgYCAAAALIAhBAWogB0HAjcCAABCdgYCAAAALIAcgB0GwjcCAABCdgYCAAAALIAhBAWogB0HAjcCAABCdgYCAAAALIA8gD0HAjMCAABCdgYCAAAALIAcgDBCVgYCAAAALQQggDBCVgYCAAAALIAcgJxCVgYCAAAALQQggJxCVgYCAAAALIAcgLBCVgYCAAAALQQggLBCVgYCAAAALIAcgQBCVgYCAAAALQQggQBCVgYCAAAALIAQgBEHQicCAABCdgYCAAAALQQAgESAEQZyZwIAAEJyBgIAAAAsgBkHkAkGMmcCAABCdgYCAAAALIAQgBEHQicCAABCdgYCAAAALIAQgBEHQicCAABCdgYCAAAALIAQgBEHQicCAABCdgYCAAAALA0AgJiAnQQJ0aigCACEJIAVBkMUAakEAQegA/AsAAkACQAJAAkACQAJAIARFDQAgJSEGIAMhBwNAIAcrAwD8AyAJaiIQQQV2IREgEEGgA08NAiAFQZDFAGogEUEDdGoiECAQKwMARAAAAAAAAPA/oDkDACAHQQhqIQcgBkF4aiIGDQALCyAhIAVBkMUAakHoAPwKAAAgBUKAgICA0AE3A/hFIAVB0McAaiAFQfjFAGoQhYCAgAAgBSgC1EchDQJAAkAgBSgC2EciCA0ARAAAAAAAAACAISkMAQsgCEEDcSEGAkACQAJAIAhBBEkiCUUNAEQAAAAAAAAAgCESQQAhEAwBCyAIQXxxIRFEAAAAAAAAAIAhEkEAIRAgDSEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgDSAQQQN0aiEHIAYhEANAIBIgBysDAKAhEiAHQQhqIQcgEEF/aiIQDQALCyASIAi4IhyjIRICQAJAAkAgCUUNAEQAAAAAAAAAgCEOQQAhEAwBCyAIQQNxIQkgCEF8cSERRAAAAAAAAACAIQ5BACEQIA0hBwNAIA4gBysDACASoSIbIBuioCAHQQhqKwMAIBKhIg4gDqKgIAdBEGorAwAgEqEiDiAOoqAgB0EYaisDACASoSIOIA6ioCEOIAdBIGohByARIBBBBGoiEEcNAAsgCUUNAQsgDSAQQQN0aiEHA0AgDiAHKwMAIBKhIhsgG6KgIQ4gB0EIaiEHIAZBf2oiBg0ACwsgDiAco58hKQtBACEGQQAgCEF/aiIkIAhBAkkiKBsiGkEDdCEHIBpB/////wFLDQEgB0H4////B0sNAQJAAkAgBw0AQQghC0EAIRoMAQsQ5YCAgABBCCEGIAdBCBDhgICAACILRQ0CCwJAIAhBAkkNACAkQQNxIREgDSsDACESQQAhCQJAAkACQCAIQX5qQQNPDQAgDSEHDAELICRBfHEhDEEAIQlBACEHA0AgCyAHaiIGIA0gB2oiEEEIaisDACIOIBKhOQMAIAZBCGogEEEQaisDACISIA6hOQMAIAZBEGogEEEYaisDACIOIBKhOQMAIAZBGGogEEEgaisDACISIA6hOQMAIAdBIGohByAMIAlBBGoiCUcNAAsgEUUNASANIAdqIQcLIAdBCGohByALIAlBA3RqIQYDQCAGIAcrAwAiDiASoTkDACAHQQhqIQcgBkEIaiEGIA4hEiARQX9qIhENAAsLQQAhByAkQQN0IixB+P///wdLDQMQ5YCAgABBCCEHICxBCBDhgICAACIMRQ0DICRBA3EhEUEAIQkCQAJAICRBf2pBA0kiLg0AICRB/P///wBxISNBACEHQQAhCQNAIAwgB2oiBiALIAdqIhArAwCZOQMAIAZBCGogEEEIaisDAJk5AwAgBkEQaiAQQRBqKwMAmTkDACAGQRhqIBBBGGorAwCZOQMAIAdBIGohByAjIAlBBGoiCUcNAAsgEUUNAQsgCyAJQQN0IgZqIQcgDCAGaiEGIBEhEANAIAYgBysDAJk5AwAgB0EIaiEHIAZBCGohBiAQQX9qIhANAAsLAkACQAJAIC5FDQBEAAAAAAAAAIAhEkEAIQYMAQsgJEEDcSEJICRB/P///wBxIRBEAAAAAAAAAIAhEkEAIQYgDCEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByAQIAZBBGoiBkcNAAsgCUUNAQsgDCAGQQN0aiEHA0AgEiAHKwMAoCESIAdBCGohByARQX9qIhENAAsLIBIgJLijISoMBAtBACEsQQghDEQAAAAAAAAAgCEqIAgNA0QAAAAAAAAAACESQQEhKAwECyARQQ1B/JjAgAAQnYGAgAAACyAGIAcQlYGAgAAACyAHICwQlYGAgAAACyAIQQNxIQYCQAJAICRBA08NAEQAAAAAAAAAACESQQAhEAwBCyAIQXxxIRFEAAAAAAAAAAAhEkEAIRAgDSEHA0AgB0EYaisDACIOIAdBEGorAwAiGyAHQQhqKwMAIhwgBysDACIdIBIgEiASYhsiEiASIB0gHSAdYhsiHSASIB1kGyISIBIgEmIbIhIgEiAcIBwgHGIbIhwgEiAcZBsiEiASIBJiGyISIBIgGyAbIBtiGyIbIBIgG2QbIhIgEiASYhsiEiASIA4gDiAOYhsiDiASIA5kGyESIAdBIGohByARIBBBBGoiEEcNAAsgBkUNAQsgDSAQQQN0aiEHA0AgBysDACIOIBIgEiASYhsiEiASIA4gDiAOYhsiDiASIA5kGyESIAdBCGohByAGQX9qIgYNAAsLIBIgFKMhEgJAIAUoAsBHICJrQQJLDQAgBUHAxwBqICJBA0EIQQgQtYCAgAAgBSgCxEchLSAFKALIRyEiCyAtICJBA3RqIgcgEjkDECAHICo5AwggByApOQMAIAUgIkEDaiIiNgLIRwJAICgNACAMICxBCBDigICAAAsCQCAaRQ0AIAsgGkEDdEEIEOKAgIAACwJAIAUoAtBHIgdFDQAgBSgC1EcgB0EDdEEIEOKAgIAACyAnQQFqIidBBEcNAAsgBSAFKQLARzcD6CIgBSAFKALIRzYC8CIQ5YCAgAACQAJAAkACQAJAAkBBwCxBCBDkgICAACIRRQ0AAkACQAJAAkAgAg0AQX8hDQwBCyACQX9qIg24IQ5BACEQIAEhBgNAIAYoAgAiB0HHBUsNAyARIAdBA3RqIgkgELggDqNEAAAAAAAA8L+gIhIgCSsDAKA5AwAgB0HkAmohCSAHQeQCTw0CIAZBBGohBiARIAlBA3RqIgcgEiASRAAAAAAAAPg/oqJEAAAAAAAA4L+gIAcrAwCgOQMAIBBBAmohECAKQXxqIgoNAAsLIAVBAjYCgEYgBSABNgL4RSAFIAI2AvxFIAVB0McAaiAFQfjFAGoQkoCAgABBACEJIAVBADYCgEUgBUKAgICAgAE3AvhEIAVBAjYCkEVBACEGAkACQCANRQ0AIAUoAthHIgdFDQEgBSgC1EciCygCAEF/c0EBcSEGIA1BAUYNAEEBIA1rQQAgB2tNDQEgAkF+aiIKQQNxIRACQAJAIAJBfWpBA08NAEEBIQcMAQsgC0EQaiEHIApBfHEhCEEAIQoDQCAHKAIAQX9zQQFxIAdBfGooAgBBf3NBAXEgB0F4aigCAEF/c0EBcSAHQXRqKAIAQX9zQQFxIAZqampqIQYgB0EQaiEHIAggCkEEaiIKRw0ACyAQRQ0BIApBAWohBwsgCyAHQQJ0aiEHA0AgBygCAEF/c0EBcSAGaiEGIAdBBGohByAQQX9qIhANAAsLIAUgAjYC/EUgBSABNgL4RSAFIAVBkMUAajYCgEYgDSAFQfjFAGoQlICAgAAhGwJAAkAgAkUNACAFKAKQRSIQRQ0BQQEhByABKAIAIBBwRSEJIAJBAUYNAAJAIAJBAkYNACANQQFxIQsgAUEIaiEHIA1BfnEhCEEAIQoDQCAJIAdBfGooAgAgEHBFaiAHKAIAIBBwRWohCSAHQQhqIQcgCCAKQQJqIgpHDQALIAtFDQEgCkEBaiEHCyAJIAEgB0ECdGooAgAgEHBFaiEJCyAGuCANQQEgDUEBSxu4IhKjIRwgCbggAkEBIAJBAUsbuCIOoyEdIAJBfmoiCCAFQdDHAGogBUGQxQBqEJWAgIAAISkCQCAFKAL4RCAFKAKARSIGa0EDSw0AIAVB+MQAaiAGQQRBCEEIELWAgIAAIAUoAoBFIQYLIAUoAvxEIAZBA3RqIgcgKTkDGCAHIB05AxAgByAbOQMIIAcgHDkDACAFIAZBBGo2AoBFIAVBAzYCkEVBACEGQQAhEAJAAkAgDUUNACAFKALYRyIHRQ0BIAUoAtRHIgsoAgBBA3BFIRAgDUEBRg0AQQEgDWtBACAHa00NAUEBIQcCQCACQQNGDQAgAkEBcSEMIAtBCGohByACQf7///8AcSEKQQIhCQNAIBAgB0F8aigCAEEDcEVqIAcoAgBBA3BFaiEQIAdBCGohByAKIAlBAmoiCUcNAAsgDEUNASAJQX9qIQcLIBAgCyAHQQJ0aigCAEEDcEVqIRALIAUgAjYC/EUgBSABNgL4RSAFIAVBkMUAajYCgEYgDSAFQfjFAGoQlICAgAAhGwJAAkAgAkUNACAFKAKQRSIJRQ0BQQEhByABKAIAIAlwRSEGIAJBAUYNAAJAIAJBAkYNACANQQFxIQwgAUEIaiEHIA1BfnEhC0EAIQoDQCAGIAdBfGooAgAgCXBFaiAHKAIAIAlwRWohBiAHQQhqIQcgCyAKQQJqIgpHDQALIAxFDQEgCkEBaiEHCyAGIAEgB0ECdGooAgAgCXBFaiEGCyAQuCASoyEcIAa4IA6jIR0gCCAFQdDHAGogBUGQxQBqEJWAgIAAISkCQCAFKAL4RCAFKAKARSIGa0EDSw0AIAVB+MQAaiAGQQRBCEEIELWAgIAAIAUoAoBFIQYLIAUoAvxEIAZBA3RqIgcgKTkDGCAHIB05AxAgByAbOQMIIAcgHDkDACAFIAZBBGo2AoBFIAVBBTYCkEVBACEGQQAhEAJAAkAgDUUNACAFKALYRyIHRQ0BIAUoAtRHIgsoAgBBBXBFIRAgDUEBRg0AQQEgDWtBACAHa00NAUEBIQcCQCACQQNGDQAgAkEBcSEMIAtBCGohByACQf7///8AcSEKQQIhCQNAIBAgB0F8aigCAEEFcEVqIAcoAgBBBXBFaiEQIAdBCGohByAKIAlBAmoiCUcNAAsgDEUNASAJQX9qIQcLIBAgCyAHQQJ0aigCAEEFcEVqIRALIAUgAjYC/EUgBSABNgL4RSAFIAVBkMUAajYCgEYgDSAFQfjFAGoQlICAgAAhGwJAAkAgAkUNACAFKAKQRSIJRQ0BQQEhByABKAIAIAlwRSEGIAJBAUYNAAJAIAJBAkYNACANQQFxIQwgAUEIaiEHIA1BfnEhC0EAIQoDQCAGIAdBfGooAgAgCXBFaiAHKAIAIAlwRWohBiAHQQhqIQcgCyAKQQJqIgpHDQALIAxFDQEgCkEBaiEHCyAGIAEgB0ECdGooAgAgCXBFaiEGCyAQuCASoyEcIAa4IA6jIR0gCCAFQdDHAGogBUGQxQBqEJWAgIAAISkCQCAFKAL4RCAFKAKARSIGa0EDSw0AIAVB+MQAaiAGQQRBCEEIELWAgIAAIAUoAoBFIQYLIAUoAvxEIAZBA3RqIgcgKTkDGCAHIB05AxAgByAbOQMIIAcgHDkDACAFIAZBBGo2AoBFIAVBBzYCkEVBACEQQQAhBgJAAkAgDUUNACAFKALYRyIHRQ0BIAUoAtRHIgsoAgBBB3BFIQYgDUEBRg0AQQEgDWtBACAHa00NAUEBIQcCQCACQQNGDQAgAkEBcSEMIAtBCGohByACQf7///8AcSEKQQIhCQNAIAYgB0F8aigCAEEHcEVqIAcoAgBBB3BFaiEGIAdBCGohByAKIAlBAmoiCUcNAAsgDEUNASAJQX9qIQcLIAYgCyAHQQJ0aigCAEEHcEVqIQYLIAUgAjYC/EUgBSABNgL4RSAFIAVBkMUAajYCgEYgDSAFQfjFAGoQlICAgAAhGwJAAkAgAkUNACAFKAKQRSIJRQ0BQQEhByABKAIAIAlwRSEQIAJBAUYNAAJAIAJBAkYNACANQQFxIQwgAUEIaiEHIA1BfnEhC0EAIQoDQCAQIAdBfGooAgAgCXBFaiAHKAIAIAlwRWohECAHQQhqIQcgCyAKQQJqIgpHDQALIAxFDQEgCkEBaiEHCyAQIAEgB0ECdGooAgAgCXBFaiEQCyAGuCASoyEcIBC4IA6jIR0gCCAFQdDHAGogBUGQxQBqEJWAgIAAISkCQCAFKAL4RCAFKAKARSIGa0EDSw0AIAVB+MQAaiAGQQRBCEEIELWAgIAAIAUoAoBFIQYLIAUoAvxEIAZBA3RqIgcgKTkDGCAHIB05AxAgByAbOQMIIAcgHDkDACAFIAZBBGo2AoBFIAVBCjYCkEVBACEGQQAhEAJAAkAgDUUNACAFKALYRyIHRQ0BIAUoAtRHIgsoAgBBCnBFIRAgDUEBRg0AQQEgDWtBACAHa00NAUEBIQcCQCACQQNGDQAgAkEBcSEMIAtBCGohByACQf7///8AcSEKQQIhCQNAIBAgB0F8aigCAEEKcEVqIAcoAgBBCnBFaiEQIAdBCGohByAKIAlBAmoiCUcNAAsgDEUNASAJQX9qIQcLIBAgCyAHQQJ0aigCAEEKcEVqIRALIAUgAjYC/EUgBSABNgL4RSAFIAVBkMUAajYCgEYgDSAFQfjFAGoQlICAgAAhGwJAAkAgAkUNACAFKAKQRSIJRQ0BQQEhByABKAIAIAlwRSEGIAJBAUYNAAJAIAJBAkYNACANQQFxIQwgAUEIaiEHIA1BfnEhC0EAIQoDQCAGIAdBfGooAgAgCXBFaiAHKAIAIAlwRWohBiAHQQhqIQcgCyAKQQJqIgpHDQALIAxFDQEgCkEBaiEHCyAGIAEgB0ECdGooAgAgCXBFaiEGCyAQuCASoyEcIAa4IA6jIR0gCCAFQdDHAGogBUGQxQBqEJWAgIAAISkCQCAFKAL4RCAFKAKARSIGa0EDSw0AIAVB+MQAaiAGQQRBCEEIELWAgIAAIAUoAoBFIQYLIAUoAvxEIAZBA3RqIgcgKTkDGCAHIB05AxAgByAbOQMIIAcgHDkDACAFIAZBBGo2AoBFIAVBFDYCkEVBACEGQQAhEAJAAkAgDUUNACAFKALYRyIHRQ0BIAUoAtRHIgsoAgBBFHBFIRAgDUEBRg0AQQEgDWtBACAHa00NAUEBIQcCQCACQQNGDQAgAkEBcSEMIAtBCGohByACQf7///8AcSEKQQIhCQNAIBAgB0F8aigCAEEUcEVqIAcoAgBBFHBFaiEQIAdBCGohByAKIAlBAmoiCUcNAAsgDEUNASAJQX9qIQcLIBAgCyAHQQJ0aigCAEEUcEVqIRALIAUgAjYC/EUgBSABNgL4RSAFIAVBkMUAajYCgEYgDSAFQfjFAGoQlICAgAAhGwJAAkAgAkUNACAFKAKQRSIJRQ0BQQEhByABKAIAIAlwRSEGIAJBAUYNAAJAIAJBAkYNACANQQFxIQwgAUEIaiEHIA1BfnEhC0EAIQoDQCAGIAdBfGooAgAgCXBFaiAHKAIAIAlwRWohBiAHQQhqIQcgCyAKQQJqIgpHDQALIAxFDQEgCkEBaiEHCyAGIAEgB0ECdGooAgAgCXBFaiEGCyAQuCASoyEcIAa4IA6jIR0gCCAFQdDHAGogBUGQxQBqEJWAgIAAISkCQCAFKAL4RCAFKAKARSIGa0EDSw0AIAVB+MQAaiAGQQRBCEEIELWAgIAAIAUoAoBFIQYLIAUoAvxEIAZBA3RqIgcgKTkDGCAHIB05AxAgByAbOQMIIAcgHDkDACAFIAZBBGo2AoBFIAVBGTYCkEVBACEGQQAhEAJAAkAgDUUNACAFKALYRyIHRQ0BIAUoAtRHIgsoAgBBGXBFIRAgDUEBRg0AQQEgDWtBACAHa00NAUEBIQcCQCACQQNGDQAgAkEBcSEMIAtBCGohByACQf7///8AcSEKQQIhCQNAIBAgB0F8aigCAEEZcEVqIAcoAgBBGXBFaiEQIAdBCGohByAKIAlBAmoiCUcNAAsgDEUNASAJQX9qIQcLIBAgCyAHQQJ0aigCAEEZcEVqIRALIAUgAjYC/EUgBSABNgL4RSAFIAVBkMUAajYCgEYgDSAFQfjFAGoQlICAgAAhGwJAAkAgAkUNACAFKAKQRSIJRQ0BQQEhByABKAIAIAlwRSEGIAJBAUYNAAJAIAJBAkYNACANQQFxIQwgAUEIaiEHIA1BfnEhC0EAIQoDQCAGIAdBfGooAgAgCXBFaiAHKAIAIAlwRWohBiAHQQhqIQcgCyAKQQJqIgpHDQALIAxFDQEgCkEBaiEHCyAGIAEgB0ECdGooAgAgCXBFaiEGCyAQuCASoyEcIAa4IA6jIR0gCCAFQdDHAGogBUGQxQBqEJWAgIAAISkCQCAFKAL4RCAFKAKARSIGa0EDSw0AIAVB+MQAaiAGQQRBCEEIELWAgIAAIAUoAoBFIQYLIAUoAvxEIAZBA3RqIgcgKTkDGCAHIB05AxAgByAbOQMIIAcgHDkDACAFIAZBBGo2AoBFIAVBMjYCkEVBACEGQQAhEAJAAkAgDUUNACAFKALYRyIHRQ0BIAUoAtRHIgsoAgBBMnBFIRAgDUEBRg0AQQEgDWtBACAHa00NAUEBIQcCQCACQQNGDQAgAkEBcSEMIAtBCGohByACQf7///8AcSEKQQIhCQNAIBAgB0F8aigCAEEycEVqIAcoAgBBMnBFaiEQIAdBCGohByAKIAlBAmoiCUcNAAsgDEUNASAJQX9qIQcLIBAgCyAHQQJ0aigCAEEycEVqIRALIAUgAjYC/EUgBSABNgL4RSAFIAVBkMUAajYCgEYgDSAFQfjFAGoQlICAgAAhGwJAAkAgAkUNACAFKAKQRSIJRQ0BQQEhByABKAIAIAlwRSEGIAJBAUYNAAJAIAJBAkYNACANQQFxIQwgAUEIaiEHIA1BfnEhC0EAIQoDQCAGIAdBfGooAgAgCXBFaiAHKAIAIAlwRWohBiAHQQhqIQcgCyAKQQJqIgpHDQALIAxFDQEgCkEBaiEHCyAGIAEgB0ECdGooAgAgCXBFaiEGCyAQuCASoyEcIAa4IA6jIR0gCCAFQdDHAGogBUGQxQBqEJWAgIAAISkCQCAFKAL4RCAFKAKARSIGa0EDSw0AIAVB+MQAaiAGQQRBCEEIELWAgIAAIAUoAoBFIQYLIAUoAvxEIAZBA3RqIgcgKTkDGCAHIB05AxAgByAbOQMIIAcgHDkDACAFIAZBBGo2AoBFIAVB5AA2ApBFQQAhBkEAIRACQAJAIA1FDQAgBSgC2EciB0UNASAFKALURyILKAIAQeQAcEUhECANQQFGDQBBASANa0EAIAdrTQ0BQQEhBwJAIAJBA0YNACACQQFxIQwgC0EIaiEHIAJB/v///wBxIQpBAiEJA0AgECAHQXxqKAIAQeQAcEVqIAcoAgBB5ABwRWohECAHQQhqIQcgCiAJQQJqIglHDQALIAxFDQEgCUF/aiEHCyAQIAsgB0ECdGooAgBB5ABwRWohEAsgBSACNgL8RSAFIAE2AvhFIAUgBUGQxQBqNgKARiANIAVB+MUAahCUgICAACEbAkACQCACRQ0AIAUoApBFIglFDQFBASEHIAEoAgAgCXBFIQYgAkEBRg0AAkAgAkECRg0AIA1BAXEhCyABQQhqIQcgDUF+cSENQQAhCgNAIAYgB0F8aigCACAJcEVqIAcoAgAgCXBFaiEGIAdBCGohByANIApBAmoiCkcNAAsgC0UNASAKQQFqIQcLIAYgASAHQQJ0aigCACAJcEVqIQYLIBC4IBKjIRIgBrggDqMhDiAIIAVB0McAaiAFQZDFAGoQlYCAgAAhHAJAIAUoAvhEIAUoAoBFIgZrQQNLDQAgBUH4xABqIAZBBEEIQQgQtYCAgAAgBSgCgEUhBgsgBSgC/EQgBkEDdGoiByAcOQMYIAcgDjkDECAHIBs5AwggByASOQMAIAUgBkEEajYCgEUgBUEKNgKQRiAFQoOAgIDQADcCiEYgBUKBgICAIDcCgEZBCCEHA0AgBSAFQfjFAGogB2ooAgAiBjYCsEcgBUEKNgLARyAFIAE2ApBFIAUgAjYClEUgBSAFQbDHAGo2ApxFIAUgBUHAxwBqNgKYRSACIAZrIAVBkMUAahCWgICAACESAkAgBSgCgEUiBiAFKAL4REcNACAFQfjEAGoQuYCAgAALIAUoAvxEIAZBA3RqIBI5AwAgBSAGQQFqNgKARSAFQeQANgLARyAFKAKwRyEGIAUgATYCkEUgBSACNgKURSAFIAVBsMcAajYCnEUgBSAFQcDHAGo2AphFIAIgBmsgBUGQxQBqEJaAgIAAIRICQCAFKAKARSIGIAUoAvhERw0AIAVB+MQAahC5gICAAAsgBSgC/EQgBkEDdGogEjkDACAFIAZBAWo2AoBFIAVBCjYCwEcgBSgCsEchBiAFIAE2ApBFIAUgAjYClEUgBSAFQbDHAGo2ApxFIAUgBUHAxwBqNgKYRSACIAZrIAVBkMUAahCXgICAACESAkAgBSgCgEUiBiAFKAL4REcNACAFQfjEAGoQuYCAgAALIAUoAvxEIAZBA3RqIBI5AwAgBSAGQQFqNgKARSAFQeQANgLARyAFKAKwRyEGIAUgATYCkEUgBSACNgKURSAFIAVBsMcAajYCnEUgBSAFQcDHAGo2AphFIAIgBmsgBUGQxQBqEJeAgIAAIRICQCAFKAKARSIGIAUoAvhERw0AIAVB+MQAahC5gICAAAsgBSgC/EQgBkEDdGogEjkDACAFIAZBAWo2AoBFIAdBBGoiB0EcRw0ACyAFIAUpAvhENwP4IiAFIAUoAoBFNgKAIwJAIAUoAtBHIgdFDQAgBSgC1EcgB0ECdEEEEOKAgIAAC0EIIQwCQCAERQ0AEOWAgIAAAkACQAJAICVBCBDhgICAACIMRQ0AIB4NAUEAIRAMAgtBCCAlEJWBgIAAAAsgBEEBcSEBIARB/v///wBxIQlBACEQIAwhByADIQYDQCAHIAYrAwBEAAAAAAAA8L+gRAAAAAAAIHZAozkDACAHQQhqIAZBCGorAwBEAAAAAAAA8L+gRAAAAAAAIHZAozkDACAHQRBqIQcgBkEQaiEGIAkgEEECaiIQRw0ACyABRQ0BCyAMIBBBA3QiB2ogAyAHaisDAEQAAAAAAADwv6BEAAAAAAAgdkCjOQMACyAFQQA2AvBGIAVCgICAgIABNwLoRiAFIAw2AqBFIAUgFzYCnEUgBSAWNgKYRSAFQoCAgIAgNwKQRSAFIAQ2AqRFIARBfmoiCkH/////AUsgCkEDdCIiQfj///8HS3IhJiAFQcDHAGpBCGohKCAFQdDHAGpBCGohJyAFQfjFAGpBCGohISAFQZDFAGpBCGohI0EAIS1BACEHA0BBACAjIAdBA3RqIgYoAgQiGkF/aiIXIBpBAkkiEBsiJEEDdCEHICRB/////wFLDRkgB0H4////B0sNGSAGKAIAIQhBACEGAkACQCAHDQBBCCENQQAhJAwBCxDlgICAAEEIIQkgB0EIEOGAgIAAIg1FDRsLAkAgEA0AIBdBA3EhCSAIKwMAIRJBACEBAkACQAJAIBpBfmpBA08NACAIIQcMAQsgF0F8cSELQQAhAUEAIQcDQCANIAdqIgYgCCAHaiIQQQhqKwMAIg4gEqE5AwAgBkEIaiAQQRBqKwMAIhIgDqE5AwAgBkEQaiAQQRhqKwMAIg4gEqE5AwAgBkEYaiAQQSBqKwMAIhIgDqE5AwAgB0EgaiEHIAsgAUEEaiIBRw0ACyAJRQ0BIAggB2ohBwsgB0EIaiEHIA0gAUEDdGohBgNAIAYgBysDACIOIBKhOQMAIAdBCGohByAGQQhqIQYgDiESIAlBf2oiCQ0ACwsgFyEGCyAFIA02AvhGIAUgJDYC9EYgBSAGNgL8RkEAIRBBACAGQX9qIiwgBkECSSIJGyIXQQN0IQcCQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQCAXQf////8BSw0AIAdB+P///wdLDQBBACEBAkACQCAHDQBBCCELQQAhFwwBCxDlgICAAEEIIRAgB0EIEOGAgIAAIgtFDQELAkAgCQ0AICxBA3EhCSANKwMAIRICQAJAAkAgBkF+akEDTw0AQQAhAQwBCyAsQXxxISRBACEBQQAhBwNAIAsgB2oiBkQAAAAAAADwP0QAAAAAAAAAACASIA0gB2oiEEEIaisDACIOokQAAAAAAAAAAGMbOQMAIAZBCGpEAAAAAAAA8D9EAAAAAAAAAAAgDiAQQRBqKwMAIhKiRAAAAAAAAAAAYxs5AwAgBkEQakQAAAAAAADwP0QAAAAAAAAAACASIBBBGGorAwAiDqJEAAAAAAAAAABjGzkDACAGQRhqRAAAAAAAAPA/RAAAAAAAAAAAIA4gEEEgaisDACISokQAAAAAAAAAAGMbOQMAIAdBIGohByAkIAFBBGoiAUcNAAsgCUUNASANIAdqIQ0LIA1BCGohByALIAFBA3RqIQYDQCAGRAAAAAAAAPA/RAAAAAAAAAAAIBIgBysDACIOokQAAAAAAAAAAGMbOQMAIAdBCGohByAGQQhqIQYgDiESIAlBf2oiCQ0ACwsgLCEBCyAFIAE2AohHIAUgCzYChEcgBSAXNgKARyAFIAo2AoxGQQAhByAFQQA2AohGIAUgGjYChEYgBSAINgKARiAFIAVB9MYAajYC/EUgBSAFQYDHAGo2AvhFICYNAUEIIRBBCCEGAkAgCkUNABDlgICAAEEIIQcgIkEIEOGAgIAAIgZFDQILIAVBADYC2EcgBSAGNgLURyAFIAo2AtBHIAVBADYC/EQgBSAnNgL4RCAFIAY2AoBFIAVB+MUAaiAFQfjEAGoQqICAgAAgBSAFKQLQRzcDkEcgBSAFKALYRzYCmEcgBSAKNgKIRiAFQQA2AoRGIAUgGjYCgEYgBSAINgL8RSAFIAVB9MYAajYC+EUCQCAKRQ0AEOWAgIAAICJBCBDhgICAACIQRQ0DCyAFQQA2AthHIAUgEDYC1EcgBSAKNgLQRyAFQQA2AvxEIAUgJzYC+EQgBSAQNgKARSAFQfjFAGogBUH4xABqEKGAgIAAIAUgBSkC0Ec3A6BHIAUgBSgC2Ec2AqhHAkACQCAFKAKYRyIBDQBEAAAAAAAAAIAhKUQAAAAAAAAAgCEqDAELIAUoApRHIQ0gAUEDcSEGAkACQAJAIAFBBEkiC0UNAEQAAAAAAAAAgCEOQQAhEAwBCyABQXxxIQlEAAAAAAAAAIAhDkEAIRAgDSEHA0AgDiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCEOIAdBIGohByAJIBBBBGoiEEcNAAsgBkUNAQsgDSAQQQN0aiEHIAYhEANAIA4gBysDAKAhDiAHQQhqIQcgEEF/aiIQDQALCyABQQNxISQCQAJAAkAgC0UNAEQAAAAAAAAAgCESQQAhEAwBCyABQXxxIQlEAAAAAAAAAIAhEkEAIRAgDSEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByAJIBBBBGoiEEcNAAsgJEUNAQsgDSAQQQN0aiEHIAYhEANAIBIgBysDAKAhEiAHQQhqIQcgEEF/aiIQDQALCyASIAG4Ih2jIRICQAJAAkAgC0UNAEQAAAAAAAAAgCEbQQAhEAwBCyABQXxxIQlEAAAAAAAAAIAhG0EAIRAgDSEHA0AgGyAHKwMAIBKhIhwgHKKgIAdBCGorAwAgEqEiGyAboqAgB0EQaisDACASoSIbIBuioCAHQRhqKwMAIBKhIhsgG6KgIRsgB0EgaiEHIAkgEEEEaiIQRw0ACyAkRQ0BCyANIBBBA3RqIQcDQCAbIAcrAwAgEqEiHCAcoqAhGyAHQQhqIQcgBkF/aiIGDQALCyAOIB2jISkgGyAdo58hKgsgBSAKNgKERiAFQQA2AoBGIAUgBUH0xgBqNgL8RSAFIAVBkMcAajYC+EUCQAJAIAoNAEEIIQcMAQsQ5YCAgAAgIkEIEOGAgIAAIgdFDQQLIAVBADYC2EcgBSAHNgLURyAFIAo2AtBHIAVBADYC/EQgBSAnNgL4RCAFIAc2AoBFIAVB+MUAaiAFQfjEAGoQooCAgAAgBSgC1EchLkQAAAAAAAAAgCESRAAAAAAAAACAIQ4CQCAFKALYRyIBRQ0AIAFBA3EhBgJAAkAgAUEETw0ARAAAAAAAAACAIQ5BACEQDAELIAFBfHEhCUQAAAAAAAAAgCEOQQAhECAuIQcDQCAOIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIQ4gB0EgaiEHIAkgEEEEaiIQRw0ACyAGRQ0BCyAuIBBBA3RqIQcDQCAOIAcrAwCgIQ4gB0EIaiEHIAZBf2oiBg0ACwsgBSgC0EchFyAFIAo2AohGIAVBADYChEYgBSAaNgKARiAFIAg2AvxFIAUgBUGQxwBqNgL4RSAFQbDHAGogBUH4xQBqEIKAgIAAIAUoArRHIS8CQCAFKAK4RyINRQ0AIA1BA3EhBgJAAkAgDUEETw0ARAAAAAAAAACAIRJBACEQDAELIA1BfHEhCUQAAAAAAAAAgCESQQAhECAvIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIAkgEEEEaiIQRw0ACyAGRQ0BCyAvIBBBA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsgBSAKNgKERiAFQQA2AoBGIAUgBUH0xgBqNgL8RSAFIAVBkMcAajYC+EUCQAJAIAoNAEEIIQcMAQsQ5YCAgAAgIkEIEOGAgIAAIgdFDQULIAVBADYC2EcgBSAHNgLURyAFIAo2AtBHIAVBADYC/EQgBSAnNgL4RCAFIAc2AoBFIAVB+MUAaiAFQfjEAGoQo4CAgAAgBSgC1EchM0QAAAAAAAAAgCEbRAAAAAAAAACAIRwCQCAFKALYRyILRQ0AIAtBA3EhBgJAAkAgC0EETw0ARAAAAAAAAACAIRxBACEQDAELIAtBfHEhCUQAAAAAAAAAgCEcQQAhECAzIQcDQCAcIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRwgB0EgaiEHIAkgEEEEaiIQRw0ACyAGRQ0BCyAzIBBBA3RqIQcDQCAcIAcrAwCgIRwgB0EIaiEHIAZBf2oiBg0ACwsgBSgC0EchLCAFIAo2AohGIAVBADYChEYgBSAaNgKARiAFIAg2AvxFIAUgBUGQxwBqNgL4RSAFQcDHAGogBUH4xQBqEIOAgIAAIAUoAsRHITICQCAFKALIRyIkRQ0AICRBA3EhBgJAAkAgJEEETw0ARAAAAAAAAACAIRtBACEQDAELICRBfHEhCUQAAAAAAAAAgCEbQQAhECAyIQcDQCAbIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRsgB0EgaiEHIAkgEEEEaiIQRw0ACyAGRQ0BCyAyIBBBA3RqIQcDQCAbIAcrAwCgIRsgB0EIaiEHIAZBf2oiBg0ACwsgBSAKNgKERiAFQQA2AoBGIAUgBUH0xgBqNgL8RSAFIAVBkMcAajYC+EUCQAJAIAoNAEEIIQcMAQsQ5YCAgAAgIkEIEOGAgIAAIgdFDQYLIAFBASABQQFLG7ghKyANQQEgDUEBSxu4ITAgC0EBIAtBAUsbuCExICRBASAkQQFLG7ghNSAFQQA2AthHIAUgBzYC1EcgBSAKNgLQRyAFQQA2AvxEIAUgJzYC+EQgBSAHNgKARSAFQfjFAGogBUH4xABqEKSAgIAAIAUoAtRHIQ0CQAJAIAUoAthHIgENAEQAAAAAAAAAgCEdDAELIAFBA3EhBgJAAkAgAUEETw0ARAAAAAAAAACAIR1BACEQDAELIAFBfHEhCUQAAAAAAAAAgCEdQQAhECANIQcDQCAdIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIR0gB0EgaiEHIAkgEEEEaiIQRw0ACyAGRQ0BCyANIBBBA3RqIQcDQCAdIAcrAwCgIR0gB0EIaiEHIAZBf2oiBg0ACwsgDiAroyEOIBIgMKMhEiAcIDGjIRwgGyA1oyEbIAUoAtBHIRAgHSABQQEgAUEBSxu4oyEdAkAgBSgC6EYgBSgC8EYiBmtBBksNACAFQejGAGogBkEHQQhBCBC1gICAACAFKALwRiEGCyAFKALsRiAGQQN0aiIHIB05AzAgByAbOQMoIAcgHDkDICAHIBI5AxggByAOOQMQIAcgKjkDCCAHICk5AwAgBSAGQQdqNgLwRgJAIBBFDQAgDSAQQQN0QQgQ4oCAgAALAkAgBSgCwEciB0UNACAyIAdBA3RBCBDigICAAAsCQCAsRQ0AIDMgLEEDdEEIEOKAgIAACwJAIAUoArBHIgdFDQAgLyAHQQN0QQgQ4oCAgAALAkAgF0UNACAuIBdBA3RBCBDigICAAAsCQAJAIAUoAqhHIgENAEQAAAAAAAAAgCEpRAAAAAAAAACAISoMAQsgBSgCpEchDSABQQNxIQYCQAJAAkAgAUEESSILRQ0ARAAAAAAAAACAIQ5BACEQDAELIAFBfHEhCUQAAAAAAAAAgCEOQQAhECANIQcDQCAOIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIQ4gB0EgaiEHIAkgEEEEaiIQRw0ACyAGRQ0BCyANIBBBA3RqIQcgBiEQA0AgDiAHKwMAoCEOIAdBCGohByAQQX9qIhANAAsLIAFBA3EhJAJAAkACQCALRQ0ARAAAAAAAAACAIRJBACEQDAELIAFBfHEhCUQAAAAAAAAAgCESQQAhECANIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIAkgEEEEaiIQRw0ACyAkRQ0BCyANIBBBA3RqIQcgBiEQA0AgEiAHKwMAoCESIAdBCGohByAQQX9qIhANAAsLIBIgAbgiHaMhEgJAAkACQCALRQ0ARAAAAAAAAACAIRtBACEQDAELIAFBfHEhCUQAAAAAAAAAgCEbQQAhECANIQcDQCAbIAcrAwAgEqEiHCAcoqAgB0EIaisDACASoSIbIBuioCAHQRBqKwMAIBKhIhsgG6KgIAdBGGorAwAgEqEiGyAboqAhGyAHQSBqIQcgCSAQQQRqIhBHDQALICRFDQELIA0gEEEDdGohBwNAIBsgBysDACASoSIcIByioCEbIAdBCGohByAGQX9qIgYNAAsLIA4gHaMhKSAbIB2jnyEqCyAFIAo2AoRGIAVBADYCgEYgBSAFQfTGAGo2AvxFIAUgBUGgxwBqNgL4RQJAAkAgCg0AQQghBwwBCxDlgICAACAiQQgQ4YCAgAAiB0UNBwsgBUEANgLYRyAFIAc2AtRHIAUgCjYC0EcgBUEANgL8RCAFICc2AvhEIAUgBzYCgEUgBUH4xQBqIAVB+MQAahCigICAACAFKALURyEuRAAAAAAAAACAIRJEAAAAAAAAAIAhDgJAIAUoAthHIgFFDQAgAUEDcSEGAkACQCABQQRPDQBEAAAAAAAAAIAhDkEAIRAMAQsgAUF8cSEJRAAAAAAAAACAIQ5BACEQIC4hBwNAIA4gBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhDiAHQSBqIQcgCSAQQQRqIhBHDQALIAZFDQELIC4gEEEDdGohBwNAIA4gBysDAKAhDiAHQQhqIQcgBkF/aiIGDQALCyAFKALQRyEXIAUgCjYCiEYgBUEANgKERiAFIBo2AoBGIAUgCDYC/EUgBSAFQaDHAGo2AvhFIAVBsMcAaiAFQfjFAGoQgoCAgAAgBSgCtEchLwJAIAUoArhHIg1FDQAgDUEDcSEGAkACQCANQQRPDQBEAAAAAAAAAIAhEkEAIRAMAQsgDUF8cSEJRAAAAAAAAACAIRJBACEQIC8hBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgCSAQQQRqIhBHDQALIAZFDQELIC8gEEEDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgBkF/aiIGDQALCyAFIAo2AoRGIAVBADYCgEYgBSAFQfTGAGo2AvxFIAUgBUGgxwBqNgL4RQJAAkAgCg0AQQghBwwBCxDlgICAACAiQQgQ4YCAgAAiB0UNCAsgBUEANgLYRyAFIAc2AtRHIAUgCjYC0EcgBUEANgL8RCAFICc2AvhEIAUgBzYCgEUgBUH4xQBqIAVB+MQAahCjgICAACAFKALURyEzRAAAAAAAAACAIRtEAAAAAAAAAIAhHAJAIAUoAthHIgtFDQAgC0EDcSEGAkACQCALQQRPDQBEAAAAAAAAAIAhHEEAIRAMAQsgC0F8cSEJRAAAAAAAAACAIRxBACEQIDMhBwNAIBwgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhHCAHQSBqIQcgCSAQQQRqIhBHDQALIAZFDQELIDMgEEEDdGohBwNAIBwgBysDAKAhHCAHQQhqIQcgBkF/aiIGDQALCyAFKALQRyEsIAUgCjYCiEYgBUEANgKERiAFIBo2AoBGIAUgCDYC/EUgBSAFQaDHAGo2AvhFIAVBwMcAaiAFQfjFAGoQg4CAgAAgBSgCxEchMgJAIAUoAshHIiRFDQAgJEEDcSEGAkACQCAkQQRPDQBEAAAAAAAAAIAhG0EAIRAMAQsgJEF8cSEJRAAAAAAAAACAIRtBACEQIDIhBwNAIBsgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhGyAHQSBqIQcgCSAQQQRqIhBHDQALIAZFDQELIDIgEEEDdGohBwNAIBsgBysDAKAhGyAHQQhqIQcgBkF/aiIGDQALCyAFIAo2AoRGIAVBADYCgEYgBSAFQfTGAGo2AvxFIAUgBUGgxwBqNgL4RQJAAkAgCg0AQQghBwwBCxDlgICAACAiQQgQ4YCAgAAiB0UNCQsgAUEBIAFBAUsbuCErIA1BASANQQFLG7ghMCALQQEgC0EBSxu4ITEgJEEBICRBAUsbuCE1IAVBADYC2EcgBSAHNgLURyAFIAo2AtBHIAVBADYC/EQgBSAnNgL4RCAFIAc2AoBFIAVB+MUAaiAFQfjEAGoQpICAgAAgBSgC1EchDQJAAkAgBSgC2EciAQ0ARAAAAAAAAACAIR0MAQsgAUEDcSEGAkACQCABQQRPDQBEAAAAAAAAAIAhHUEAIRAMAQsgAUF8cSEJRAAAAAAAAACAIR1BACEQIA0hBwNAIB0gBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhHSAHQSBqIQcgCSAQQQRqIhBHDQALIAZFDQELIA0gEEEDdGohBwNAIB0gBysDAKAhHSAHQQhqIQcgBkF/aiIGDQALCyAOICujIQ4gEiAwoyESIBwgMaMhHCAbIDWjIRsgBSgC0EchECAdIAFBASABQQFLG7ijIR0CQCAFKALoRiAFKALwRiIGa0EGSw0AIAVB6MYAaiAGQQdBCEEIELWAgIAAIAUoAvBGIQYLIAUoAuxGIAZBA3RqIgcgHTkDMCAHIBs5AyggByAcOQMgIAcgEjkDGCAHIA45AxAgByAqOQMIIAcgKTkDACAFIAZBB2o2AvBGAkAgEEUNACANIBBBA3RBCBDigICAAAsCQCAFKALARyIHRQ0AIDIgB0EDdEEIEOKAgIAACwJAICxFDQAgMyAsQQN0QQgQ4oCAgAALAkAgBSgCsEciB0UNACAvIAdBA3RBCBDigICAAAsCQCAXRQ0AIC4gF0EDdEEIEOKAgIAACyAFIBo2AvxFIAUgCDYC+EUgBSAFQfTGAGo2AoBGIAogBUH4xQBqEJiAgIAAISkgBSAKNgKIRiAFQQA2AoRGIAUgGjYCgEYgBSAINgL8RSAFIAVB9MYAajYC+EUCQAJAIAoNAEEIIQcMAQsQ5YCAgAAgIkEIEOGAgIAAIgdFDQoLIAVBADYC2EcgBSAHNgLURyAFIAo2AtBHIAVBADYC/EQgBSAnNgL4RCAFIAc2AoBFIAVB+MUAaiAFQfjEAGoQpYCAgAAgBSgC1EchLAJAAkAgBSgC2EciAQ0ARAAAAAAAAACAIRsMAQsgAUEDcSEGAkACQCABQQRPDQBEAAAAAAAAAIAhG0EAIRAMAQsgAUF8cSEJRAAAAAAAAACAIRtBACEQICwhBwNAIBsgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhGyAHQSBqIQcgCSAQQQRqIhBHDQALIAZFDQELICwgEEEDdGohBwNAIBsgBysDAKAhGyAHQQhqIQcgBkF/aiIGDQALCyAFKALQRyEaIAUgCjYChEYgBUEANgKARiAFIAVB9MYAajYC/EUgBSAFQYDHAGo2AvhFAkACQCAKDQBBCCEHDAELEOWAgIAAICJBCBDhgICAACIHRQ0LCyAFQQA2AthHIAUgBzYC1EcgBSAKNgLQRyAFQQA2AvxEIAUgJzYC+EQgBSAHNgKARSAFQfjFAGogBUH4xABqEKaAgIAAIAUoAtRHIS4CQAJAIAUoAthHIg0NAEQAAAAAAAAAgCEcDAELIA1BA3EhBgJAAkAgDUEETw0ARAAAAAAAAACAIRxBACEQDAELIA1BfHEhCUQAAAAAAAAAgCEcQQAhECAuIQcDQCAcIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRwgB0EgaiEHIAkgEEEEaiIQRw0ACyAGRQ0BCyAuIBBBA3RqIQcDQCAcIAcrAwCgIRwgB0EIaiEHIAZBf2oiBg0ACwsgBSgC0EchJCAFIAo2AoRGIAVBADYCgEYgBSAFQfTGAGo2AvxFIAUgBUGAxwBqNgL4RQJAAkAgCg0AQQghBwwBCxDlgICAACAiQQgQ4YCAgAAiB0UNDAsgBUEANgLYRyAFIAc2AtRHIAUgCjYC0EcgBUEANgL8RCAFICc2AvhEIAUgBzYCgEUgBUH4xQBqIAVB+MQAahCngICAACAFKALURyEvRAAAAAAAAACAIRJEAAAAAAAAAIAhDgJAIAUoAthHIghFDQAgCEEDcSEGAkACQCAIQQRPDQBEAAAAAAAAAIAhDkEAIRAMAQsgCEF8cSEJRAAAAAAAAACAIQ5BACEQIC8hBwNAIA4gBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhDiAHQSBqIQcgCSAQQQRqIhBHDQALIAZFDQELIC8gEEEDdGohBwNAIA4gBysDAKAhDiAHQQhqIQcgBkF/aiIGDQALCyAFKALQRyEXIAUgCjYCgEYgBUEANgL8RSAFIAVB9MYAajYC+EUgBUHAxwBqIAVB+MUAahCEgICAACAFKALERyEzAkAgBSgCyEciC0UNACALQQNxIQYCQAJAIAtBBE8NAEQAAAAAAAAAgCESQQAhEAwBCyALQXxxIQlEAAAAAAAAAIAhEkEAIRAgMyEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByAJIBBBBGoiEEcNAAsgBkUNAQsgMyAQQQN0aiEHA0AgEiAHKwMAoCESIAdBCGohByAGQX9qIgYNAAsLIAUgCjYChEYgBUEANgKARiAFIAVBgMcAajYC/EUgBSAFQfTGAGo2AvhFAkACQCAKDQBBCCEHDAELEOWAgIAAICJBCBDhgICAACIHRQ0NCyABQQEgAUEBSxu4ISogDUEBIA1BAUsbuCErIAhBASAIQQFLG7ghMCALQQEgC0EBSxu4ITEgBUEANgLYRyAFIAc2AtRHIAUgCjYC0EcgBUEANgL8RCAFICc2AvhEIAUgBzYCgEUgBUH4xQBqIAVB+MQAahCpgICAACAFKALURyENAkACQCAFKALYRyIBDQBEAAAAAAAAAIAhHQwBCyABQQNxIQYCQAJAIAFBBE8NAEQAAAAAAAAAgCEdQQAhEAwBCyABQXxxIQlEAAAAAAAAAIAhHUEAIRAgDSEHA0AgHSAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCEdIAdBIGohByAJIBBBBGoiEEcNAAsgBkUNAQsgDSAQQQN0aiEHA0AgHSAHKwMAoCEdIAdBCGohByAGQX9qIgYNAAsLIBsgKqMhGyAcICujIRwgDiAwoyEOIBIgMaMhEiAFKALQRyEQIB0gAUEBIAFBAUsbuKMhHQJAIAUoAuhGIAUoAvBGIgZrQQVLDQAgBUHoxgBqIAZBBkEIQQgQtYCAgAAgBSgC8EYhBgsgBSgC7EYgBkEDdGoiByAdOQMoIAcgEjkDICAHIA45AxggByAcOQMQIAcgGzkDCCAHICk5AwAgBSAGQQZqNgLwRgJAIBBFDQAgDSAQQQN0QQgQ4oCAgAALAkAgBSgCwEciB0UNACAzIAdBA3RBCBDigICAAAsCQCAXRQ0AIC8gF0EDdEEIEOKAgIAACwJAICRFDQAgLiAkQQN0QQgQ4oCAgAALAkAgGkUNACAsIBpBA3RBCBDigICAAAsgBUEKNgKQRiAFQoOAgIDQADcCiEYgBUKBgICAIDcCgEYgBUKAgICA0AA3AvhFQQAhDQNAIAUgISANQQJ0aigCACIHNgKwRyAFIAogB2siBzYCiEUgBUEANgKERSAHQQN0IQYgBSAFQZDHAGo2AoBFIAUgBUGwxwBqNgL8RCAFIAVBkMcAajYC+EQgB0H/////AUsNKCAGQfj///8HSw0oAkACQCAGDQBBCCEQQQAhBwwBCxDlgICAAEEIIQkgBkEIEOGAgIAAIhBFDSoLIAVBADYCyEcgBSAQNgLERyAFIAc2AsBHIAVBADYC1EcgBSAoNgLQRyAFIBA2AthHIAVB+MQAaiAFQdDHAGoQqoCAgAAgBSgCxEchCAJAAkAgBSgCyEciAQ0ARAAAAAAAAACAIRIMAQsgAUEDcSEGAkACQCABQQRPDQBEAAAAAAAAAIAhEkEAIRAMAQsgAUF8cSEJRAAAAAAAAACAIRJBACEQIAghBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgCSAQQQRqIhBHDQALIAZFDQELIAggEEEDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgBkF/aiIGDQALCyAFKALARyEGIBIgAUEBIAFBAUsbuKMhEgJAIAUoAvBGIgcgBSgC6EZHDQAgBUHoxgBqELmAgIAACyAFKALsRiAHQQN0aiASOQMAIAUgB0EBajYC8EYCQCAGRQ0AIAggBkEDdEEIEOKAgIAACyAFIAogBSgCsEdrIgc2AohFQQAhECAFQQA2AoRFIAdBA3QhBiAFIAVBoMcAajYCgEUgBSAFQbDHAGo2AvxEIAUgBUGgxwBqNgL4RCAHQf////8BSw0OIAZB+P///wdLDQ4CQAJAIAYNAEEIIQlBACEHDAELEOWAgIAAQQghECAGQQgQ4YCAgAAiCUUNDwsgBUEANgLIRyAFIAk2AsRHIAUgBzYCwEcgBUEANgLURyAFICg2AtBHIAUgCTYC2EcgBUH4xABqIAVB0McAahCqgICAACAFKALERyEIAkACQCAFKALIRyIBDQBEAAAAAAAAAIAhEgwBCyABQQNxIQYCQAJAIAFBBE8NAEQAAAAAAAAAgCESQQAhEAwBCyABQXxxIQlEAAAAAAAAAIAhEkEAIRAgCCEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByAJIBBBBGoiEEcNAAsgBkUNAQsgCCAQQQN0aiEHA0AgEiAHKwMAoCESIAdBCGohByAGQX9qIgYNAAsLIAUoAsBHIQYgEiABQQEgAUEBSxu4oyESAkAgBSgC8EYiByAFKALoRkcNACAFQejGAGoQuYCAgAALIAUoAuxGIAdBA3RqIBI5AwAgBSAHQQFqNgLwRgJAIAZFDQAgCCAGQQN0QQgQ4oCAgAALIAUgCiAFKAKwR2siBzYCiEVBACEQIAVBADYChEUgB0EDdCEGIAUgBUGQxwBqNgKARSAFIAVBsMcAajYC/EQgBSAFQaDHAGo2AvhEIAdB/////wFLDQ8gBkH4////B0sNDwJAAkAgBg0AQQghCUEAIQcMAQsQ5YCAgABBCCEQIAZBCBDhgICAACIJRQ0QCyAFQQA2AshHIAUgCTYCxEcgBSAHNgLARyAFQQA2AtRHIAUgKDYC0EcgBSAJNgLYRyAFQfjEAGogBUHQxwBqEKqAgIAAIAUoAsRHIQgCQAJAIAUoAshHIgENAEQAAAAAAAAAgCESDAELIAFBA3EhBgJAAkAgAUEETw0ARAAAAAAAAACAIRJBACEQDAELIAFBfHEhCUQAAAAAAAAAgCESQQAhECAIIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIAkgEEEEaiIQRw0ACyAGRQ0BCyAIIBBBA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsgBSgCwEchBiASIAFBASABQQFLG7ijIRICQCAFKALwRiIHIAUoAuhGRw0AIAVB6MYAahC5gICAAAsgBSgC7EYgB0EDdGogEjkDACAFIAdBAWo2AvBGAkAgBkUNACAIIAZBA3RBCBDigICAAAsgDUEBaiINQQVGDRAMAAsLIBAgBxCVgYCAAAALIAcgIhCVgYCAAAALQQggIhCVgYCAAAALQQggIhCVgYCAAAALQQggIhCVgYCAAAALQQggIhCVgYCAAAALQQggIhCVgYCAAAALQQggIhCVgYCAAAALQQggIhCVgYCAAAALQQggIhCVgYCAAAALQQggIhCVgYCAAAALQQggIhCVgYCAAAALQQggIhCVgYCAAAALIBAgBhCVgYCAAAALIBAgBhCVgYCAAAALAkAgBSgCoEciB0UNACAFKAKkRyAHQQN0QQgQ4oCAgAALAkAgBSgCkEciB0UNACAFKAKURyAHQQN0QQgQ4oCAgAALAkAgBSgCgEciB0UNACAFKAKERyAHQQN0QQgQ4oCAgAALAkAgBSgC9EYiB0UNACAFKAL4RiAHQQN0QQgQ4oCAgAALQQEhByAtQQFxIQZBASEtIAZFDQALIAUgBSkC6EY3A4BHIAUgBSgC8EY2AohHAkAgBEUNACAMIARBA3RBCBDigICAAAsgBUEANgKARSAFQoCAgICAATcC+EQgBUEwNgKQRiAFQoyAgICAAzcCiEYgBUKDgICA4AA3AoBGIAVB+MUAakEIaiEtQQAhKANAIC0gKEECdGooAgAhDCAFQQA2AphFIAVCgICAgIABNwKQRQJAAkACQCAMQQFqIiJFDQBEAAAAAAAAAIAhSUQAAAAAAAAAACEwICIgBE0NAUQAAAAAAAAAACExRAAAAAAAAAAAITVEAAAAAAAAAAAhNkQAAAAAAAAAACE3RAAAAAAAAAAAIThEAAAAAAAAAAAhOUQAAAAAAAAAACE6RAAAAAAAAAAAITtEAAAAAAAAAAAhPEQAAAAAAAAAACFDDAILQfyZwIAAQRxBmJrAgAAQqoGAgAAACyAMQQNxIRogDEF8cSEQQQEhB0QAAAAAAAAAgCAMQQEgDEEBSxu4IkejIUggDEEDdCIjQXhqIhdBA3ZBAWoiBkH+////A3EhJiAGQQFxISEgDLghKkQAAAAAAAAAACFDQQAhCUQAAAAAAAAAACE8RAAAAAAAAAAAITtEAAAAAAAAAAAhOkQAAAAAAAAAACE5RAAAAAAAAAAAIThEAAAAAAAAAAAhN0QAAAAAAAAAACE2RAAAAAAAAAAAITVEAAAAAAAAAAAhMUQAAAAAAAAAACEwIAMhCCAEIScDQCAJIQsgByEkRAAAAAAAQHZAIAggI2orAwAiEqEhHQJAAkAgDA0AIBIhDkQAAAAAAAAAACEbRAAAAAAAAAAAIUUMAQtBACENAkACQAJAIBcNACAIIQdBACEGIBIhDgwBCyAmIQkgCCEBQQAhBiASIQ4DQAJAAkACQCABIgcrAwAiGyASYw0AIBsgEmQNAUEBIQ0MAgsgEiAboSIbIA4gDiAOYhsiDiAOIBsgGyAbYhsiGyAOIBtjGyEOIAZBAWohBgwBCyAbIBKhIhsgHSAdIB1iGyIcIBwgGyAbIBtiGyIbIBwgG2MbIR0LAkACQCAHQQhqKwMAIhsgEmMNAAJAIBsgEmQNAEEBIQ0MAgsgGyASoSIbIB0gHSAdYhsiHCAcIBsgGyAbYhsiGyAcIBtjGyEdDAELIBIgG6EiGyAOIA4gDmIbIg4gDiAbIBsgG2IbIhsgDiAbYxshDiAGQQFqIQYLIAdBEGohASAJQX5qIgkNAAsgIUUNASAHQRBqIQcLAkAgBysDACIbIBJjDQACQCAbIBJkDQBBASENDAILIBsgEqEiGyAdIB0gHWIbIhwgHCAbIBsgG2IbIhsgHCAbYxshHQwBCyASIBuhIhsgDiAOIA5iGyIOIA4gGyAbIBtiGyIbIA4gG2MbIQ4gBkEBaiEGCyANQQFxuCFFIAa3IRsLIBsgKqMhKQJAIAsgBSgCkEVHDQAgBUGQxQBqELmAgIAACyAFKAKURSALQQN0aiApOQMAIAUgC0EBaiIJNgKYRSAOIA4gHaAiRKMhKwJAAkAgDEUNAEQAAAAAAAAAgCEbQQAhBgJAAkAgDEEESSIBDQAgCCEHA0AgGyAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCEbIAdBIGohByAQIAZBBGoiBkcNAAsgGkUNAQsgCCAGQQN0aiEHIBohBgNAIBsgBysDAKAhGyAHQQhqIQcgBkF/aiIGDQALCyAbIEejIRxEAAAAAAAAAIAhG0EAIQYCQAJAIAENACAIIQcDQCAbIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRsgB0EgaiEHIBAgBkEEaiIGRw0ACyAaRQ0BCyAIIAZBA3RqIQcgGiEGA0AgGyAHKwMAoCEbIAdBCGohByAGQX9qIgYNAAsLIBIgHKEhRiAbICqjIRJEAAAAAAAAAIAhG0EAIQYCQAJAIAENACAIIQcDQCAbIAcrAwAgEqEiHCAcoqAgB0EIaisDACASoSIbIBuioCAHQRBqKwMAIBKhIhsgG6KgIAdBGGorAwAgEqEiGyAboqAhGyAHQSBqIQcgECAGQQRqIgZHDQALIBpFDQELIAggBkEDdGohByAaIQYDQCAbIAcrAwAgEqEiHCAcoqAhGyAHQQhqIQcgBkF/aiIGDQALCyBGmSEcRAAAAAAAAPA/IBsgKqOfIhIgEiASYhsiEkQAAAAAAADwPyASRAAAAAAAAPA/ZBshGwwBCyASIEihmSEcRAAAAAAAAPA/IRsLIAhBCGohCCA2IB0gDiAOIA5iGyISIBIgHSAdIB1iGyIOIBIgDmMbICqiRAAAAAAAMHZAo6AhNiAkQQFqIQcgNSBFoCE1IDEgHCAboyISoCExIDcgRCAqokQAAAAAADB2QKOgITcgOEQAAAAAAADwP0QAAAAAAAAAACArRM3MzMzMzOw/ZBugITggOUQAAAAAAADwP0QAAAAAAAAAACArRJqZmZmZmbk/YxugITkgOiArRAAAAAAAAOC/oJmgITogOyApRAAAAAAAAOC/oJmgITsgPEQAAAAAAADwP0QAAAAAAAAAACApRAAAAAAAAPA/YRugITwgQ0QAAAAAAADwP0QAAAAAAAAAACApRAAAAAAAAAAAYRugIUMgMEQAAAAAAADwP0QAAAAAAAAAACASRAAAAAAAAPA/ZBugITAgIiAnQX9qIidNDQALIAlFDQAgBSgClEUhASAJQQNxIQgCQAJAAkAgC0EDSSINRQ0ARAAAAAAAAACAIRJBACEQDAELICRBfHEhBkQAAAAAAAAAgCESQQAhECABIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIAYgEEEEaiIQRw0ACyAIRQ0BCyAkQQNxIQYgASAQQQN0aiEHA0AgEiAHKwMAoCESIAdBCGohByAGQX9qIgYNAAsLIBIgCbgiHKMhEgJAAkACQCANRQ0ARAAAAAAAAACAIQ5BACEQDAELICRBfHEhBkQAAAAAAAAAgCEOQQAhECABIQcDQCAOIAcrAwAgEqEiGyAboqAgB0EIaisDACASoSIOIA6ioCAHQRBqKwMAIBKhIg4gDqKgIAdBGGorAwAgEqEiDiAOoqAhDiAHQSBqIQcgBiAQQQRqIhBHDQALIAhFDQELICRBA3EhBiABIBBBA3RqIQcDQCAOIAcrAwAgEqEiGyAboqAhDiAHQQhqIQcgBkF/aiIGDQALCyAOIByjnyFJCwJAIAUoAoBFIgcgBSgC+ERHDQAgBUH4xABqELmAgIAACyAFKAL8RCAHQQN0aiBJOQMAIAUgB0EBaiIGNgKARSAwIAUoAphFuCISoyEOIDEgEqMhGyA1IBKjIRwgNiASoyEdIDcgEqMhKSA4IBKjISogOSASoyErIDogEqMhMCA7IBKjITEgPCASoyE1IEMgEqMhEgJAIAUoAvhEIAZrQQpLDQAgBUH4xABqIAZBC0EIQQgQtYCAgAAgBSgCgEUhBgsgBSgC/EQgBkEDdGoiByAOOQNQIAcgGzkDSCAHIBw5A0AgByAdOQM4IAcgKTkDMCAHICo5AyggByArOQMgIAcgMDkDGCAHIDE5AxAgByA1OQMIIAcgEjkDACAFIAZBC2o2AoBFAkAgBSgCkEUiB0UNACAFKAKURSAHQQN0QQgQ4oCAgAALIChBAWoiKEEFRw0ACyAFIAUpAvhENwOQRyAFIAUoAoBFNgKYRyAFQQA2AphFIAVCgICAgIABNwKQRSAFKALcISEXIAVBBzYCmEYgBUKFgICA4AA3ApBGIAVCg4CAgMAANwKIRiAFQoGAgIAgNwKARiAFKALYISIiIBdBAnQiI2ohCyAFQcAWaiEMIAVB+MUAakEIaiEhIBe4ISsgArghMEEIISZBACEkQQAhJwNAAkACQCAXDQBEAAAAAAAAAAAhG0QAAAAAAAAAACEpRAAAAAAAAAAAIR1EAAAAAAAAAAAhHEQAAAAAAAAAACEqRAAAAAAAAAAAIQ4MAQsgAiAwICEgJ0ECdGooAgC3okQAAAAAAADAP6Ke/AMiCGshBkQAAAAAAAAAACEOICIhDUQAAAAAAAAAACEqRAAAAAAAAAAAIRxEAAAAAAAAAAAhHUQAAAAAAAAAACEpRAAAAAAAAAAAIRsDQAJAAkAgDSgCACIHQeQCTw0AIAwgB0ECdCIQaigCACEJIBMgEGooAgAhBwJAIA8gEGooAgAgCEkNACAJIAZJDQIgHEQAAAAAAADwP6AgHCAHQQFLGyEcIClEAAAAAAAA8D+gISkMAgsgG0QAAAAAAADwP6AgGyAHQQFLIhAbIRsgHUQAAAAAAADwP6AhHSAJIAZJDQEgHEQAAAAAAADwP6AgHCAQGyEcICpEAAAAAAAA8D+gISogKUQAAAAAAADwP6AhKQwBCyAHQeQCQeyYwIAAEJ2BgIAAAAsCQAJAIAcNAEQAAAAAAADwPyESDAELAkACQCAHQQFHDQBEAAAAAAAA8D8hEkEAIRAMAQsgB0EBcSEaIAdBfnEhAUQAAAAAAADwPyESQQAhECACIQcDQCASQQAgBiAQayIJIAkgBksbuKIgB7ijQQAgCUF/aiIJIAkgBksbuKIgB0F/arijIRIgB0F+aiEHIAEgEEECaiIQRw0ACyAaRQ0BCyASQQAgBiAQayIHIAcgBksbuKIgAiAQa7ijIRILIA5EAAAAAAAA8D8gEqGgIQ4gDUEEaiINIAtHDQALCyAqICujIRIgHCAroyEcIBsgK6MhKiAdIBuhICujIRsgKSAOoSAwoyEpIB0gDqEgMKMhDgJAIAUoApBFICRrQQVLDQAgBUGQxQBqICRBBkEIQQgQtYCAgAAgBSgClEUhJiAFKAKYRSEkCyAmICRBA3RqIgcgGzkDKCAHIBI5AyAgByAcOQMYIAcgKjkDECAHICk5AwggByAOOQMAIAUgJEEGaiIkNgKYRSAnQQFqIidBB0cNAAsCQAJAIBdFDQAgIyEQRAAAAAAAAAAAIQ5EAAAAAAAAAAAhG0QAAAAAAAAAACEcRAAAAAAAAAAAIR1EAAAAAAAAAAAhKUQAAAAAAAAAACEqICIhBgNAIAYoAgAiB0HkAk8NGAJAIBMgB0ECdCICaigCAEEBSw0AICogB7hEAAAAAABAZsCgIisgDyACaigCALggMKMiEqKgISogDkQAAAAAAADwP6AhDiAcRAAAAAAAAAAARAAAAAAAAPA/IAdB//8DcUEFcBugIRwgGyArmaAhGyAdIBKgIR0gKSASRAAAAAAAAOC/oCISIBKioCEpCyAGQQRqIQYgEEF8aiIQDQALICogMKMhEiApIDCjISkgHSAwoyEdIBwgMKMhHCAbIDCjIRsgDiAwoyEOAkAgBSgCkEUgJGtBBUsNACAFQZDFAGogJEEGQQhBCBC1gICAACAFKAKYRSEkCyAFKAKURSICICRBA3RqIgcgEjkDKCAHICk5AyAgByAdOQMYIAcgHDkDECAHIBs5AwggByAOOQMAIAUgJEEGaiIQNgKYRUQAAAAAAAAAACEORAAAAAAAAAAAIRtEAAAAAAAAAAAhHEQAAAAAAAAAACEdRAAAAAAAAAAAISlEAAAAAAAAAAAhKgNAICIoAgAiB0HjAksNGAJAIBMgB0ECdCIGaigCAEECSQ0AICogB7hEAAAAAABAZsCgIisgDyAGaigCALggMKMiEqKgISogDkQAAAAAAADwP6AhDiAcRAAAAAAAAAAARAAAAAAAAPA/IAdB//8DcUEFcBugIRwgGyArmaAhGyAdIBKgIR0gKSASRAAAAAAAAOC/oCISIBKioCEpCyAiQQRqISIgI0F8aiIjDQALICogMKMhEiApIDCjISkgHSAwoyEdIBwgMKMhHCAbIDCjIRsgDiAwoyEODAELRAAAAAAAAAAAIDCjIRICQCAFKAKQRSAka0EFSw0AIAVBkMUAaiAkQQZBCEEIELWAgIAAIAUoAphFISQLIAUoApRFIgIgJEEDdGoiByASOQMoIAcgEjkDICAHIBI5AxggByASOQMQIAcgEjkDCCAHIBI5AwAgBSAkQQZqIhA2AphFIBIhKSASIR0gEiEcIBIhGyASIQ4LAkAgBSgCkEUgEGtBBUsNACAFQZDFAGogEEEGQQhBCBC1gICAACAFKAKURSECIAUoAphFIRALIAIgEEEDdGoiByASOQMoIAcgKTkDICAHIB05AxggByAcOQMQIAcgGzkDCCAHIA45AwAgBSAQQQZqNgKoRyAFIAUpApBFNwOgRyAFQQA2AoBFIAVCgICAgIABNwL4RCAFQoKAgICAAjcClEUgA0EoaiFTIANBIGohVCADQThqIVUgBUHAxgBqISwgBUG0xgBqIS4gBUGcxgBqIS8gBUH4xQBqQRhqITMgBUH4xQBqQQxqITIgBUGQxQBqQQhqISEgBUEwNgKcRSAFQfjFAGpBMGohNEEAIQcCQAJAAkACQAJAAkACQAJAAkACQANAIAUgB0EBaiImNgKQRSAhIAdBAnRqKAIAIQIgBUEANgLIRiAFQoCAgICAATcCwEYgBUIINwK4RiAFQgA3ArBGIAVCgICAgIABNwKoRiAFQgg3AqBGIAVCADcCmEYgBUKAgICAgAE3ApBGIAVCCDcCiEYgBUIANwKARiAFQoCAgICAATcC+EUgAkUNBgJAIAIgBEsNACACQX9qIgFBA3QhC0EAIQcgAUH/////AUsNCyALQfj///8HSw0LAkACQCALDQBBCCENQQAhIwwBCxDlgICAAEEIIQcgC0EIEOGAgIAAIg1FDQwgASEjCwJAIAJBAUYiWA0AIAFBA3EhDyADKwMAIRJBACEJAkACQCACQX5qQQNPDQAgAyEHDAELIAFB/P///wFxIRNBACEJQQAhBwNAIA0gB2oiBiADIAdqIhBBCGorAwAiDiASoTkDACAGQQhqIBBBEGorAwAiEiAOoTkDACAGQRBqIBBBGGorAwAiDiASoTkDACAGQRhqIBBBIGorAwAiEiAOoTkDACAHQSBqIQcgEyAJQQRqIglHDQALIA9FDQEgAyAHaiEHCyAHQQhqIQcgDSAJQQN0aiEGA0AgBiAHKwMAIg4gEqE5AwAgB0EIaiEHIAZBCGohBiAOIRIgD0F/aiIPDQALCyACQQNxIScCQAJAAkAgAUEDSSIXRQ0ARAAAAAAAAACAIRJBACEGDAELIAJB/P///wNxIRBEAAAAAAAAAIAhEkEAIQYgAyEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByAQIAZBBGoiBkcNAAsgJ0UNAQsgAyAGQQN0aiEHICchBgNAIBIgBysDAKAhEiAHQQhqIQcgBkF/aiIGDQALCyACQQNxIS0gEiACuCIcoyESAkACQAJAIBdFDQBEAAAAAAAAAIAhDkEAIQYMAQsgAkH8////A3EhEEQAAAAAAAAAgCEOQQAhBiADIQcDQCAOIAcrAwAgEqEiGyAboqAgB0EIaisDACASoSIOIA6ioCAHQRBqKwMAIBKhIg4gDqKgIAdBGGorAwAgEqEiDiAOoqAhDiAHQSBqIQcgECAGQQRqIgZHDQALIC1FDQELIAMgBkEDdGohByAnIQYDQCAOIAcrAwAgEqEiGyAboqAhDiAHQQhqIQcgBkF/aiIGDQALC0EAIQYCQAJAIAsNAEEIISRBACEoDAELEOWAgIAAIAtBCBDhgICAACIkRQ0LIAEhKAsCQAJAIAENAEQAAAAAAAAAgCEdDAELICQhByANIQYgASEQA0AgEEUNCyAHIAYrAwCZOQMAIAdBCGohByAGQQhqIQYgEEF/aiIQDQALIAEgAkF+aiIJIAEgCUkbIgdBAWoiEEEDcSEGAkACQAJAIAdBA08NAEQAAAAAAAAAgCESQQAhEAwBCyAQQfz///8DcSEPRAAAAAAAAACAIRJBACEQICQhBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgDyAQQQRqIhBHDQALIAZFDQELICQgEEEDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgBkF/aiIGDQALCyABQQNxIRBBACEGQQAhDwJAAkAgCUEDSQ0AIAFB/P///wFxIQlBACEGIA0hB0EAIQ8DQCAGIAcrAwCZRAAAAAAAADRAZWogB0EIaisDAJlEAAAAAAAANEBlaiAHQRBqKwMAmUQAAAAAAAA0QGVqIAdBGGorAwCZRAAAAAAAADRAZWohBiAHQSBqIQcgCSAPQQRqIg9HDQALIBBFDQELIA0gD0EDdGohBwNAIAYgBysDAJlEAAAAAAAANEBlaiEGIAdBCGohByAQQX9qIhANAAsLIBIgAbijIR0LQQAhEEEAIAJBfmoiIiABQQJJIlYbIhpBA3QhByAaQf////8BSw0IIAdB+P///wdLDQgCQAJAIAcNAEEIIQxBACEaDAELEOWAgIAAQQghECAHQQgQ4YCAgAAiDEUNCQsCQAJAIFZFDQBEAAAAAAAAAIAhEkQAAAAAAADwPyEqDAELICJBA3EhCSANKwMAIRICQAJAAkAgAkF9akEDSSJXRQ0AQQAhEyANIQcMAQsgIkF8cSEIQQAhE0EAIQcDQCAMIAdqIhBEAAAAAAAA8D9EAAAAAAAAAAAgEiANIAdqIg9BCGorAwAiG6JEAAAAAAAAAABjGzkDACAQQQhqRAAAAAAAAPA/RAAAAAAAAAAAIBsgD0EQaisDACISokQAAAAAAAAAAGMbOQMAIBBBEGpEAAAAAAAA8D9EAAAAAAAAAAAgEiAPQRhqKwMAIhuiRAAAAAAAAAAAYxs5AwAgEEEYakQAAAAAAADwP0QAAAAAAAAAACAbIA9BIGorAwAiEqJEAAAAAAAAAABjGzkDACAHQSBqIQcgCCATQQRqIhNHDQALIAlFDQEgDSAHaiEHCyAHQQhqIQcgDCATQQN0aiEQIAkhDwNAIBBEAAAAAAAA8D9EAAAAAAAAAAAgEiAHKwMAIhuiRAAAAAAAAAAAYxs5AwAgB0EIaiEHIBBBCGohECAbIRIgD0F/aiIPDQALCwJAAkACQCBXRQ0ARAAAAAAAAACAIRJBACEQDAELICJBA3EhEyAiQXxxIQ9EAAAAAAAAAIAhEkEAIRAgDCEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByAPIBBBBGoiEEcNAAsgE0UNAQsgDCAQQQN0aiEHA0AgEiAHKwMAoCESIAdBCGohByAJQX9qIgkNAAsLICK4ISoLIAJBAXEhWQJAAkACQCABDQBBACEJQQAhEAwBCyACQf7///8DcSEPQQAhCSADIQdBACEQA0AgB0EIaisDAEQAAAAAAAAUQBC5gYCAACEbIAkgBysDAEQAAAAAAAAUQBC5gYCAAEQAAAAAAAAAAGFqIBtEAAAAAAAAAABhaiEJIAdBEGohByAPIBBBAmoiEEcNAAsgWUUNAQsgCSADIBBBA3RqKwMARAAAAAAAABRAELmBgIAARAAAAAAAAAAAYWohCQtBACEQQQAhDwJAAkAgFw0AIAJB/P///wNxIRNBACEQIAMhB0EAIQ8DQCAQIAcrAwBEAAAAAAAAWUBjaiAHQQhqKwMARAAAAAAAAFlAY2ogB0EQaisDAEQAAAAAAABZQGNqIAdBGGorAwBEAAAAAAAAWUBjaiEQIAdBIGohByATIA9BBGoiD0cNAAsgLUUNAQsgAyAPQQN0aiEHICchDwNAIBAgBysDAEQAAAAAAABZQGNqIRAgB0EIaiEHIA9Bf2oiDw0ACwsCQAJAAkAgAQ0AQQAhD0EAIRMMAQsgAkH+////A3EhCEEAIQ8gAyEHQQAhEwNAIA8gBysDACIbRAAAAAAAADZAZSAbRAAAAAAA4HRAZnJqIAdBCGorAwAiG0QAAAAAAAA2QGUgG0QAAAAAAOB0QGZyaiEPIAdBEGohByAIIBNBAmoiE0cNAAsgWUUNAQsgDyADIBNBA3RqKwMAIhtEAAAAAAAANkBlIBtEAAAAAADgdEBmcmohDwsCQCAaRQ0AIAwgGkEDdEEIEOKAgIAACyABQQFLIQcgDiAcoyEOAkAgKEUNACAkIChBA3RBCBDigICAAAsgAUEBIAcbIRMgDp8hDgJAIAUoAoBGIgcgBSgC+EVHDQAgBUH4xQBqELmAgIAACyATuCEpIAa4IRsgBSgC/EUgB0EDdGogDjkDACAFIAdBAWo2AoBGAkAgBSgCjEYiByAFKAKERkcNACAyELmAgIAACyAbICmjIQ4gBSgCiEYgB0EDdGogHTkDACAFIAdBAWo2AoxGAkAgBSgCmEYiByAFKAKQRkcNACAzELmAgIAACyAJuCEbIBIgKqMhEiAFKAKURiAHQQN0aiAOOQMAIAUgB0EBajYCmEYCQCAFKAKkRiIHIAUoApxGRw0AIC8QuYCAgAALIBC4IQ4gGyAcoyEbIAUoAqBGIAdBA3RqIBI5AwAgBSAHQQFqNgKkRgJAIAUoArBGIgcgBSgCqEZHDQAgNBC5gICAAAsgD7ghEiAOIByjIQ4gBSgCrEYgB0EDdGogGzkDACAFIAdBAWo2ArBGAkAgBSgCvEYiByAFKAK0RkcNACAuELmAgIAACyASIByjIRIgBSgCuEYgB0EDdGogDjkDACAFIAdBAWo2ArxGAkAgBSgCyEYiByAFKALARkcNACAsELmAgIAACyAFKALERiAHQQN0aiASOQMAIAUgB0EBajYCyEYCQCAjRQ0AIA0gI0EDdEEIEOKAgIAACyAeQQNJDQBBACAiIFYbIl1B/////wFLIF1BA3QiPUH4////B0tyIV4gAkH+////A3EhCCABQQNxIT4gAkH8////A3EhDyABQfz///8BcSEMIAJBfWohXyAiQQNxIWAgIkF8cSEjIAEgIiABICJJGyJhQQFqIgdB/P///wNxISQgB0EDcSFiICK4ITAgAbghKiBTIT8gVCFXIFUhWyADIRMgHiFAA0AgAiBAQX1qSw0BAkACQCALDQBBCCEaQQAhQQwBCxDlgICAACALQQgQ4YCAgAAiGkUNCCABIUELIBNBIGohWgJAIFgNACBaKwMAIRJBACEJAkACQCAiQQNPDQAgWiEHDAELQQAhCUEAIQcDQCAaIAdqIgYgEyAHaiIQQShqKwMAIg4gEqE5AwAgBkEIaiAQQTBqKwMAIhIgDqE5AwAgBkEQaiAQQThqKwMAIg4gEqE5AwAgBkEYaiAQQcAAaisDACISIA6hOQMAIAdBIGohByAMIAlBBGoiCUcNAAsgPkUNASATIAdqQSBqIQcLIAdBCGohByAaIAlBA3RqIQYgPiEQA0AgBiAHKwMAIg4gEqE5AwAgB0EIaiEHIAZBCGohBiAOIRIgEEF/aiIQDQALC0QAAAAAAAAAgCESQQAhBgJAAkAgFw0AIFshBwNAIBIgB0FoaisDAKAgB0FwaisDAKAgB0F4aisDAKAgBysDAKAhEiAHQSBqIQcgDyAGQQRqIgZHDQALIC1FDQELIFcgBkEDdGohByAnIQYDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsgEiAcoyESRAAAAAAAAACAIQ5BACEGAkACQCAXDQAgWyEHA0AgDiAHQWhqKwMAIBKhIhsgG6KgIAdBcGorAwAgEqEiDiAOoqAgB0F4aisDACASoSIOIA6ioCAHKwMAIBKhIg4gDqKgIQ4gB0EgaiEHIA8gBkEEaiIGRw0ACyAtRQ0BCyBXIAZBA3RqIQcgJyEGA0AgDiAHKwMAIBKhIhsgG6KgIQ4gB0EIaiEHIAZBf2oiBg0ACwtBACEGAkACQCALDQBBCCFcQQAhQgwBCxDlgICAACALQQgQ4YCAgAAiXEUNByABIUILAkACQCABDQBEAAAAAAAAAIAhHQwBCyBcIQcgGiEGIAEhEANAIBBFDQcgByAGKwMAmTkDACAHQQhqIQcgBkEIaiEGIBBBf2oiEA0AC0QAAAAAAAAAgCESQQAhBgJAAkAgYUEDSQ0AIFwhBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgJCAGQQRqIgZHDQALIGJFDQELIFwgBkEDdGohByBiIQYDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsgASAiTQ0FIBIgKqMhHUEAIQZBACEQAkAgIkEDSQ0AQQAhBiAaIQdBACEQA0AgBiAHKwMAmUQAAAAAAAA0QGVqIAdBCGorAwCZRAAAAAAAADRAZWogB0EQaisDAJlEAAAAAAAANEBlaiAHQRhqKwMAmUQAAAAAAAA0QGVqIQYgB0EgaiEHIAwgEEEEaiIQRw0ACyA+RQ0BCyAaIBBBA3RqIQcgPiEQA0AgBiAHKwMAmUQAAAAAAAA0QGVqIQYgB0EIaiEHIBBBf2oiEA0ACwtBACEHIF4NAwJAAkAgPQ0AQQghKEEAIWMMAQsQ5YCAgABBCCEHID1BCBDhgICAACIoRQ0EIF0hYwsCQAJAIFZFDQBEAAAAAAAAAIAhEkQAAAAAAADwPyErDAELIBorAwAhEkEAIRMCQAJAAkAgX0EDSSINRQ0AIBohBwwBC0EAIQcDQCAoIAdqIhBEAAAAAAAA8D9EAAAAAAAAAAAgEiAaIAdqIglBCGorAwAiG6JEAAAAAAAAAABjGzkDACAQQQhqRAAAAAAAAPA/RAAAAAAAAAAAIBsgCUEQaisDACISokQAAAAAAAAAAGMbOQMAIBBBEGpEAAAAAAAA8D9EAAAAAAAAAAAgEiAJQRhqKwMAIhuiRAAAAAAAAAAAYxs5AwAgEEEYakQAAAAAAADwP0QAAAAAAAAAACAbIAlBIGorAwAiEqJEAAAAAAAAAABjGzkDACAHQSBqIQcgIyATQQRqIhNHDQALIGBFDQEgGiAHaiEHCyAHQQhqIQcgKCATQQN0aiEQIGAhCQNAIBBEAAAAAAAA8D9EAAAAAAAAAAAgEiAHKwMAIhuiRAAAAAAAAAAAYxs5AwAgB0EIaiEHIBBBCGohECAbIRIgCUF/aiIJDQALC0QAAAAAAAAAgCESQQAhEAJAIA0NACAoIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHICMgEEEEaiIQRw0ACyAwISsgYEUNAQsgKCAQQQN0aiEHIGAhEANAIBIgBysDAKAhEiAHQQhqIQcgEEF/aiIQDQALIDAhKwtBACETAkACQAJAIAENAEEAIRAMAQsgPyEHQQAhEANAIAcrAwBEAAAAAAAAFEAQuYGAgAAhGyATIAdBeGorAwBEAAAAAAAAFEAQuYGAgABEAAAAAAAAAABhaiAbRAAAAAAAAAAAYWohEyAHQRBqIQcgCCAQQQJqIhBHDQALIFlFDQELIBMgWiAQQQN0aisDAEQAAAAAAAAUQBC5gYCAAEQAAAAAAAAAAGFqIRMLQQAhEEEAIQkCQAJAIBcNAEEAIRAgWyEHQQAhCQNAIBAgB0FoaisDAEQAAAAAAABZQGNqIAdBcGorAwBEAAAAAAAAWUBjaiAHQXhqKwMARAAAAAAAAFlAY2ogBysDAEQAAAAAAABZQGNqIRAgB0EgaiEHIA8gCUEEaiIJRw0ACyAtRQ0BCyBXIAlBA3RqIQcgJyEJA0AgECAHKwMARAAAAAAAAFlAY2ohECAHQQhqIQcgCUF/aiIJDQALC0EAIQkCQAJAAkAgAQ0AQQAhDQwBCyA/IQdBACENA0AgCSAHQXhqKwMAIhtEAAAAAAAANkBlIBtEAAAAAADgdEBmcmogBysDACIbRAAAAAAAADZAZSAbRAAAAAAA4HRAZnJqIQkgB0EQaiEHIAggDUECaiINRw0ACyBZRQ0BCyAJIFogDUEDdGorAwAiG0QAAAAAAAA2QGUgG0QAAAAAAOB0QGZyaiEJCwJAIGNFDQAgKCBjQQN0QQgQ4oCAgAALIA4gHKMhDgJAIEJFDQAgXCBCQQN0QQgQ4oCAgAALIA6fIQ4CQCAFKAKARiIHIAUoAvhFRw0AIAVB+MUAahC5gICAAAsgBrghGyAFKAL8RSAHQQN0aiAOOQMAIAUgB0EBajYCgEYCQCAFKAKMRiIHIAUoAoRGRw0AIDIQuYCAgAALIBsgKaMhDiAFKAKIRiAHQQN0aiAdOQMAIAUgB0EBajYCjEYCQCAFKAKYRiIHIAUoApBGRw0AIDMQuYCAgAALIBO4IRsgEiAroyESIAUoApRGIAdBA3RqIA45AwAgBSAHQQFqNgKYRgJAIAUoAqRGIgcgBSgCnEZHDQAgLxC5gICAAAsgELghDiAbIByjIRsgBSgCoEYgB0EDdGogEjkDACAFIAdBAWo2AqRGAkAgBSgCsEYiByAFKAKoRkcNACA0ELmAgIAACyAJuCESIA4gHKMhDiAFKAKsRiAHQQN0aiAbOQMAIAUgB0EBajYCsEYCQCAFKAK8RiIHIAUoArRGRw0AIC4QuYCAgAALIBIgHKMhEiAFKAK4RiAHQQN0aiAOOQMAIAUgB0EBajYCvEYCQCAFKALIRiIHIAUoAsBGRw0AICwQuYCAgAALIAUoAsRGIAdBA3RqIBI5AwAgBSAHQQFqNgLIRgJAIEFFDQAgGiBBQQN0QQgQ4oCAgAALID9BIGohPyBXQSBqIVcgW0EgaiFbIFohEyBAQXxqIkBBA08NAAsLIAUoAoBGIgdBAXYiDEEBIAxBAUsbuCErIAxBA3QhFyAMQfz//z9xIQggDEEDcSEiIAdBf2oiJ7ghHUEAISQgDEF/akEDSSEjQQAhGgNAIAVB+MUAaiAaaiINKAIEIQkCQAJAIA0oAggiAg0ARAAAAAAAAACAIRtEAAAAAAAAAIAhHAwBCyACQQNxIQYCQAJAAkAgAkEESSITRQ0ARAAAAAAAAACAIQ5BACEQDAELIAJBfHEhD0QAAAAAAAAAgCEOQQAhECAJIQcDQCAOIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIQ4gB0EgaiEHIA8gEEEEaiIQRw0ACyAGRQ0BCyAJIBBBA3RqIQcgBiEQA0AgDiAHKwMAoCEOIAdBCGohByAQQX9qIhANAAsLIAJBA3EhAQJAAkACQCATRQ0ARAAAAAAAAACAIRJBACEQDAELIAJBfHEhD0QAAAAAAAAAgCESQQAhECAJIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIA8gEEEEaiIQRw0ACyABRQ0BCyAJIBBBA3RqIQcgBiEQA0AgEiAHKwMAoCESIAdBCGohByAQQX9qIhANAAsLIBIgArgiKaMhEgJAAkACQCATRQ0ARAAAAAAAAACAIRxBACEQDAELIAJBfHEhD0QAAAAAAAAAgCEcQQAhECAJIQcDQCAcIAcrAwAgEqEiGyAboqAgB0EIaisDACASoSIbIBuioCAHQRBqKwMAIBKhIhsgG6KgIAdBGGorAwAgEqEiGyAboqAhHCAHQSBqIQcgDyAQQQRqIhBHDQALIAFFDQELIAkgEEEDdGohBwNAIBwgBysDACASoSIbIBuioCEcIAdBCGohByAGQX9qIgYNAAsLIA4gKaMhGyAcICmjnyEcCwJAICcgAkkNACAnIAJB2JrAgAAQnYGAgAAACwJAAkAgDCACSw0AIAkgJ0EDdGorAwAhKSAJKwMAISpEAAAAAAAAAIAhEkQAAAAAAAAAgCEOAkACQCACIAxGDQAgAiAMayITQQNxIQYCQAJAAkAgDCACa0F8TQ0ARAAAAAAAAACAIQ5BACEQDAELIAkgF2ohByATQXxxIQ9EAAAAAAAAAIAhDkEAIRADQCAOIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIQ4gB0EgaiEHIA8gEEEEaiIQRw0ACyAGRQ0BCyAJIBdqIBBBA3RqIQcDQCAOIAcrAwCgIQ4gB0EIaiEHIAZBf2oiBg0ACwsgDiATuKMhDiAMDQBEAAAAAAAAAIAhEgwBC0EAIQYCQCAjDQBEAAAAAAAAAIAhEkEAIQYgCSEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByAIIAZBBGoiBkcNAAsgIkUNAQsgCSAGQQN0aiEHICIhBgNAIBIgBysDAKAhEiAHQQhqIQcgBkF/aiIGDQALCyApICqhISkgDiASICujoSESAkAgBSgC+EQgBSgCgEUiBmtBA0sNACAFQfjEAGogBkEEQQhBCBC1gICAACAFKAKARSEGCyAFKAL8RCAGQQN0aiIHIBI5AxggByApOQMQIAcgHDkDCCAHIBs5AwAgBSAGQQRqIgk2AoBFICRBAWoiJEEHRg0BICRBDGwhEwNAIAVB+MUAaiATaiIHKAIEIQFEAAAAAAAAAIAhDkQAAAAAAAAAgCESAkAgBygCCCICRQ0AIAJBA3EhBgJAAkAgAkEETw0ARAAAAAAAAACAIRJBACEQDAELIAJBfHEhD0QAAAAAAAAAgCESQQAhECABIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIA8gEEEEaiIQRw0ACyAGRQ0BCyABIBBBA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIAZBf2oiBg0ACwsCQCACIA0oAggiByACIAdJGyIHRQ0AIBIgAkEBIAJBAUsbuKMhEiANKAIEIQICQAJAIAdBAUcNAEEAIRBEAAAAAAAAAIAhDgwBCyAHQQFxIQsgB0F+cSEPQQAhEEQAAAAAAAAAgCEOIAEhByACIQYDQCAOIAYrAwAgG6EgBysDACASoaKgIAZBCGorAwAgG6EgB0EIaisDACASoaKgIQ4gB0EQaiEHIAZBEGohBiAPIBBBAmoiEEcNAAsgC0UNAQsgDiACIBBBA3QiB2orAwAgG6EgASAHaisDACASoaKgIQ4LIA4gHaMhEgJAIAkgBSgC+ERHDQAgBUH4xABqELmAgIAACyAFKAL8RCAJQQN0aiASOQMAIAUgCUEBaiIJNgKARSATQQxqIhNB1ABGDQIMAAsLIAwgAiACQeiawIAAEJyBgIAAAAsgGkEMaiIaQdQARw0ACwJAIAUoAvhFIgdFDQAgBSgC/EUgB0EDdEEIEOKAgIAACwJAIAUoAoRGIgdFDQAgBSgCiEYgB0EDdEEIEOKAgIAACwJAIAUoApBGIgdFDQAgBSgClEYgB0EDdEEIEOKAgIAACwJAIAUoApxGIgdFDQAgBSgCoEYgB0EDdEEIEOKAgIAACwJAIAUoAqhGIgdFDQAgBSgCrEYgB0EDdEEIEOKAgIAACwJAIAUoArRGIgdFDQAgBSgCuEYgB0EDdEEIEOKAgIAACwJAIAUoAsBGIgdFDQAgBSgCxEYgB0EDdEEIEOKAgIAAC0EBIQcgJkECRw0ACyAFIAUpAvhENwOwRyAFIAUoAoBFNgK4R0EIIRNBCCEJQQghBgJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAIARFDQAQ5YCAgAACQAJAAkACQCAlQQgQ4YCAgAAiCUUNACAeDQFBACEQDAILQQggJRCVgYCAAAALIARBAXEhAiAEQf7///8AcSEPQQAhECAJIQcgAyEGA0AgByAGKwMARAAAAAAAQGbAoEQAAAAAACBmQKM5AwAgB0EIaiAGQQhqKwMARAAAAAAAQGbAoEQAAAAAACBmQKM5AwAgB0EQaiEHIAZBEGohBiAPIBBBAmoiEEcNAAsgAkUNAQsgCSAQQQN0IgdqIAMgB2orAwBEAAAAAABAZsCgRAAAAAAAIGZAozkDAAsQ5YCAgAAgJUEIEOGAgIAAIgZFDQEgBEEDdCEQIAQgHiAEIB5JGyIHQQFqIQIgB0EDdEEIaiEPQQAhBwNAIA8gB0YNAyAGIAdqIAkgB2orAwCZOQMAIBAgB0EIaiIHRw0ACwtBACEaQQAhFwJAIB9FDQAQ5YCAgAAgIEEIEOGAgIAAIhNFDQMgHiEXCwJAIARBAkkNACAeQQNxIQIgAysDACESQQAhAQJAAkAgCkEDTw0AIAMhBwwBCyAeQXxxIQ1BACEBQQAhBwNAIBMgB2oiECADIAdqIg9BCGorAwAiDiASoTkDACAQQQhqIA9BEGorAwAiEiAOoTkDACAQQRBqIA9BGGorAwAiDiASoTkDACAQQRhqIA9BIGorAwAiEiAOoTkDACAHQSBqIQcgDSABQQRqIgFHDQALIB4hGiACRQ0BIAMgB2ohBwsgB0EIaiEHIBMgAUEDdGohEANAIBAgBysDACIOIBKhOQMAIAdBCGohByAQQQhqIRAgDiESIAJBf2oiAg0ACyAeIRoLQQAhEEEAIBpBf2oiCCAaQQJJGyIgQQN0IQcgIEH/////AUsNAyAHQfj///8HSw0DQQAhIgJAAkAgBw0AQQghJ0EAISAMAQsQ5YCAgABBCCEQIAdBCBDhgICAACInRQ0ECwJAIBpBAkkNACAIQQNxIQIgEysDACESAkACQAJAIBpBfmpBA08NAEEAIQEgEyEHDAELIAhBfHEhDUEAIQFBACEHA0AgJyAHaiIQRAAAAAAAAPA/RAAAAAAAAAAAIBIgEyAHaiIPQQhqKwMAIg6iRAAAAAAAAAAAYxs5AwAgEEEIakQAAAAAAADwP0QAAAAAAAAAACAOIA9BEGorAwAiEqJEAAAAAAAAAABjGzkDACAQQRBqRAAAAAAAAPA/RAAAAAAAAAAAIBIgD0EYaisDACIOokQAAAAAAAAAAGMbOQMAIBBBGGpEAAAAAAAA8D9EAAAAAAAAAAAgDiAPQSBqKwMAIhKiRAAAAAAAAAAAYxs5AwAgB0EgaiEHIA0gAUEEaiIBRw0ACyACRQ0BIBMgB2ohBwsgB0EIaiEHICcgAUEDdGohEANAIBBEAAAAAAAA8D9EAAAAAAAAAAAgEiAHKwMAIg6iRAAAAAAAAAAAYxs5AwAgB0EIaiEHIBBBCGohECAOIRIgAkF/aiICDQALCyAIISILEOWAgIAAQYABQQgQ4YCAgAAiI0UNBEQAAAAAAAAAgCEdRAAAAAAAAACAISlEAAAAAAAAAIAhKkQAAAAAAAAAgCEOAkAgBEUNACAEQQNxIRACQAJAAkAgHkEDTw0ARAAAAAAAAACAIQ5BACEPDAELIARB/P///wBxIQJEAAAAAAAAAIAhDkEAIQ8gCSEHA0AgDiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCEOIAdBIGohByACIA9BBGoiD0cNAAsgEEUNAQsgCSAPQQN0aiEHA0AgDiAHKwMAoCEOIAdBCGohByAQQX9qIhANAAsLIARBA3EhEAJAAkACQCAeQQNPDQBEAAAAAAAAAIAhEkEAIQ8MAQsgBEH8////AHEhAkQAAAAAAAAAgCESQQAhDyAJIQcDQCASIAcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIRIgB0EgaiEHIAIgD0EEaiIPRw0ACyAQRQ0BCyAJIA9BA3RqIQcDQCASIAcrAwCgIRIgB0EIaiEHIBBBf2oiEA0ACwsgBEEDcSEQIBIgBLgiKaMhEgJAAkACQCAeQQNPDQBEAAAAAAAAAIAhG0EAIQ8MAQsgBEH8////AHEhAkQAAAAAAAAAgCEbQQAhDyAJIQcDQCAbIAcrAwAgEqEiHCAcoqAgB0EIaisDACASoSIbIBuioCAHQRBqKwMAIBKhIhsgG6KgIAdBGGorAwAgEqEiGyAboqAhGyAHQSBqIQcgAiAPQQRqIg9HDQALIBBFDQELIAkgD0EDdGohBwNAIBsgBysDACASoSIcIByioCEbIAdBCGohByAQQX9qIhANAAsLIARBA3EhECAOICmjISogGyApo58hKQJAAkAgHkEDTw0ARAAAAAAAAACAIQ5BACEPDAELIARB/P///wBxIQJEAAAAAAAAAIAhDkEAIQ8gBiEHA0AgDiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCEOIAdBIGohByACIA9BBGoiD0cNAAsgEEUNAQsgBiAPQQN0aiEHA0AgDiAHKwMAoCEOIAdBCGohByAQQX9qIhANAAsLAkACQCAEDQBBACECRAAAAAAAAPA/IRREAAAAAAAAAAAhK0EIIQtEAAAAAAAAAAAhMEEIIQxEAAAAAAAAAIAhMUQAAAAAAAAAACE1RAAAAAAAAAAAITYMAQsQ5YCAgAAgJUEIEOGAgIAAIgtFDQYgBEEDdCEQQQAhBwNAIBAgB0YNCCALIAdqIAYgB2orAwAiEiASIBKiojkDACAQIAdBCGoiB0cNAAsgBCAeIAQgHkkbIg1BAWoiAUEDcSEQAkACQAJAIA1BA08NAEQAAAAAAAAAgCESQQAhDwwBCyABQfz///8BcSECRAAAAAAAAACAIRJBACEPIAshBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgAiAPQQRqIg9HDQALIBBFDQELIAsgD0EDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgEEF/aiIQDQALCxDlgICAACAlQQgQ4YCAgAAiDEUNCCASIBSjITEgBEEDdCEQQQAhBwNAIBAgB0YNCiAMIAdqIAYgB2orAwAiEiASoiISIBIgEqKiOQMAIBAgB0EIaiIHRw0ACyABQQNxIRACQAJAAkAgDUEDTw0ARAAAAAAAAACAIRJBACEPDAELIAFB/P///wFxIQJEAAAAAAAAAIAhEkEAIQ8gDCEHA0AgEiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCESIAdBIGohByACIA9BBGoiD0cNAAsgEEUNAQsgDCAPQQN0aiEHA0AgEiAHKwMAoCESIAdBCGohByAQQX9qIhANAAsLIARBA3EhAkEAIRBBACEPAkACQCAeQQNJDQAgBEH8////AHEhAUEAIRAgBiEHQQAhDwNAIBAgBysDAEQAAAAAAADoP2RqIAdBCGorAwBEAAAAAAAA6D9kaiAHQRBqKwMARAAAAAAAAOg/ZGogB0EYaisDAEQAAAAAAADoP2RqIRAgB0EgaiEHIAEgD0EEaiIPRw0ACyACRQ0BCyAGIA9BA3RqIQcgAiEPA0AgECAHKwMARAAAAAAAAOg/ZGohECAHQQhqIQcgD0F/aiIPDQALC0EAIQ9BACEBAkACQCAeQQNJDQAgBEEDcSEIIARB/P///wBxIQ1BACEPIAYhB0EAIQEDQCAPIAcrAwBEzczMzMzM7D9kaiAHQQhqKwMARM3MzMzMzOw/ZGogB0EQaisDAETNzMzMzMzsP2RqIAdBGGorAwBEzczMzMzM7D9kaiEPIAdBIGohByANIAFBBGoiAUcNAAsgCEUNAQsgBiABQQN0aiEHA0AgDyAHKwMARM3MzMzMzOw/ZGohDyAHQQhqIQcgAkF/aiICDQALCwJAAkACQCAeDQBBACEBQQAhAgwBCyAEQQFxIQggBEH+////AHEhDUEAIQEgAyEHQQAhAgNAIAEgBysDACIbIBtEAAAAAAAA4D+inSIbIBugoUQAAAAAAADwP2FqIAdBCGorAwAiGyAbRAAAAAAAAOA/op0iGyAboKFEAAAAAAAA8D9haiEBIAdBEGohByANIAJBAmoiAkcNAAsgCEUNAQsgASADIAJBA3RqKwMAIhsgG0QAAAAAAADgP6KdIhsgG6ChRAAAAAAAAPA/YWohAQsCQAJAAkAgHg0AQQAhDUEAIQIMAQsgBEEBcSEkIARB/v///wBxIQhBACENIAMhB0EAIQIDQCAHQQhqKwMARAAAAAAAABRAELmBgIAAIRsgDSAHKwMARAAAAAAAABRAELmBgIAARAAAAAAAAAAAYWogG0QAAAAAAAAAAGFqIQ0gB0EQaiEHIAggAkECaiICRw0ACyAkRQ0BCyANIAMgAkEDdGorAwBEAAAAAAAAFEAQuYGAgABEAAAAAAAAAABhaiENCwJAAkACQCAeDQBBACECQQAhCAwBCyAEQQFxIR8gBEH+////AHEhJEEAIQIgAyEHQQAhCANAIAdBCGorAwBEAAAAAAAAJEAQuYGAgAAhGyACIAcrAwBEAAAAAAAAJEAQuYGAgABEAAAAAAAAAABhaiAbRAAAAAAAAAAAYWohAiAHQRBqIQcgJCAIQQJqIghHDQALIB9FDQELIAIgAyAIQQN0aisDAEQAAAAAAAAkQBC5gYCAAEQAAAAAAAAAAGFqIQILIBIgFKMhHSANuCAUoyErIAG4IBSjITYgD7ggFKMhMCAQuCAUoyE1CwJAAkAgIg0ARAAAAAAAAACAIRIMAQsgIkEDcSEQAkACQCAiQQRPDQBEAAAAAAAAAIAhEkEAIQ8MAQsgIkF8cSEBRAAAAAAAAACAIRJBACEPICchBwNAIBIgBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhEiAHQSBqIQcgASAPQQRqIg9HDQALIBBFDQELICcgD0EDdGohBwNAIBIgBysDAKAhEiAHQQhqIQcgEEF/aiIQDQALC0EAIQNBACEQAkACQAJAAkACQCAiQX9qIiRFDQAgIiAiQX5qIgcgIiAiQQBHayIQIAcgEEkbIg9NDQIgECAHTQ0BICRBA3EhDyAnKwMAIRtBACEQAkACQCAHQQNPDQBBACEBDAELICdBIGohByAkQXxxIQ1BACEQQQAhAQNAIBAgGyAHQWhqKwMAIhyiRAAAAAAAAAAAZGogHCAHQXBqKwMAIhuiRAAAAAAAAAAAZGogGyAHQXhqKwMAIhyiRAAAAAAAAAAAZGogHCAHKwMAIhuiRAAAAAAAAAAAZGohECAHQSBqIQcgDSABQQRqIgFHDQALIA9FDQELIAFBA3QgJ2pBCGohBwNAIBAgGyAHKwMAIhyiRAAAAAAAAAAAZGohECAHQQhqIQcgHCEbIA9Bf2oiDw0ACwsgHkEDdCEHIB5B/////wFLDQ0gB0H4////B0sNDSAeDQJBACEPRAAAAAAAAPA/IRxEAAAAAAAAAIAhG0QAAAAAAAAAACE3QQghCEQAAAAAAAAAACE4DAMLIA9BAWogIkGAjcCAABCdgYCAAAALICIgIkHwjMCAABCdgYCAAAALEOWAgIAAQQghAyAHQQgQ4YCAgAAiCEUNCkEAIQdBACEPA0AgGiAPRg0MIAggB2ogEyAHaisDAJk5AwAgB0EIaiEHIB4gD0EBaiIPRw0ACyAaIAogGiAKSRsiB0EBaiIBQQNxIQ8CQAJAAkAgB0EDTw0ARAAAAAAAAACAIRtBACEBDAELIAFB/P///wNxIQ1EAAAAAAAAAIAhG0EAIQEgCCEHA0AgGyAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCEbIAdBIGohByANIAFBBGoiAUcNAAsgD0UNAQsgCCABQQN0aiEHA0AgGyAHKwMAoCEbIAdBCGohByAPQX9qIg8NAAsLIBogCk0NDCAeuCEcIB5BA3EhAUEAIQ9BACENAkACQCAKQQNJDQAgHkH8////AXEhA0EAIQ8gEyEHQQAhDQNAIA8gBysDAJlEAAAAAAAANEBlaiAHQQhqKwMAmUQAAAAAAAA0QGVqIAdBEGorAwCZRAAAAAAAADRAZWogB0EYaisDAJlEAAAAAAAANEBlaiEPIAdBIGohByADIA1BBGoiDUcNAAsgAUUNAQsgEyANQQN0aiEHIAEhDQNAIA8gBysDAJlEAAAAAAAANEBlaiEPIAdBCGohByANQX9qIg0NAAsLIBsgHKMhGyAPuCE3QQAhD0EAIQ0CQAJAIApBA0kNACAeQQNxIRogHkH8////AXEhA0EAIQ8gEyEHQQAhDQNAIA8gBysDAJlEAAAAAAAAaUBkaiAHQQhqKwMAmUQAAAAAAABpQGRqIAdBEGorAwCZRAAAAAAAAGlAZGogB0EYaisDAJlEAAAAAAAAaUBkaiEPIAdBIGohByADIA1BBGoiDUcNAAsgGkUNAQsgEyANQQN0aiEHIAEhDQNAIA8gBysDAJlEAAAAAAAAaUBkaiEPIAdBCGohByANQX9qIg0NAAsLIBtEAAAAAAAwdkCjIRsgNyAcoyE4IA+4IByjITdBACEPQQAhDQJAIApBA0kNACAeQQNxIQMgHkH8////AXEhCkEAIQ8gEyEHQQAhDQNAIA8gBysDAJlEAAAAAACAcUBkaiAHQQhqKwMAmUQAAAAAAIBxQGRqIAdBEGorAwCZRAAAAAAAgHFAZGogB0EYaisDAJlEAAAAAACAcUBkaiEPIAdBIGohByAKIA1BBGoiDUcNAAsgA0UNAQsgEyANQQN0aiEHA0AgDyAHKwMAmUQAAAAAAIBxQGRqIQ8gB0EIaiEHIAFBf2oiAQ0ACwsgIyA3OQNwICMgODkDaCAjIBs5A2AgIyAQuCAkQQEgJEEBSxu4ozkDWCAjIBIgIkEBICJBAUsbuKM5A1AgIyACuCAUozkDSCAjICs5A0AgIyA2OQM4ICMgMDkDMCAjIDU5AyggIyAdOQMgICMgMTkDGCAjIA4gBEEBIARBAUsbuKM5AxAgIyApOQMIICMgKjkDACAjIA+4IByjOQN4AkAgHkUNACAIIB5BA3RBCBDigICAAAsCQCAERQ0AIAwgBEEDdCIHQQgQ4oCAgAAgCyAHQQgQ4oCAgAALAkAgIEUNACAnICBBA3RBCBDigICAAAsCQCAXRQ0AIBMgF0EDdEEIEOKAgIAACwJAIARFDQAgBiAEQQN0QQgQ4oCAgAALAkAgBEUNACAJIARBA3RBCBDigICAAAsgBSAFKALAIjYCkCIgBSAFKQO4IjcDiCIgBSAFKQPIIjcClCIgBSAFKALQIjYCnCIgBSAFKQPYIjcDoCIgBSAFKALgIjYCqCIgBSAFKQPoIjcCrCIgBSAFKALwIjYCtCIgBSAFKQP4IjcD+EUgBSAFKAKAIzYCgEYgBSAFKQOARzcDkEUgBSAFKAKIRzYCmEUgBSAFKQOQRzcD+EQgBSAFKAKYRzYCgEUgBSAFKQOgRzcD0EcgBSAFKAKoRzYC2EcgBSAFKAK4RzYCyEcgBSAFKQOwRzcDwEcCQCAFKAL8ISAFKAKEIiIGa0EKSw0AIAVB/CFqIAZBC0EEQQwQtYCAgAAgBSgChCIhBgsgBSgCgCIgBkEMbGoiByAFKQOIIjcCACAHIAUpA5AiNwIIIAcgBSkDmCI3AhAgByAFKQOgIjcCGCAHIAUpA6giNwIgIAcgBSkDsCI3AiggB0HIBTYCOCAHIBE2AjQgB0HIBTYCMCAHIAUpA/hFNwI8IAcgBSgCgEY2AkQgB0EQNgKAASAHICM2AnwgB0EQNgJ4IAcgBSgCmEU2AlAgByAFKQOQRTcCSCAHIAUpA/hENwJUIAcgBSgCgEU2AlwgByAFKQPQRzcCYCAHIAUoAthHNgJoIAcgBSkDwEc3AmwgByAFKALIRzYCdCAFIAZBC2oiBzYChCIgACAHNgIIIAAgBSkC/CE3AgACQCAYRQ0AIBkgGEEDdEEIEOKAgIAACwJAIBVFDQAgFiAVQQN0QQgQ4oCAgAALAkAgBSgC1CEiB0UNACAFKALYISAHQQJ0QQQQ4oCAgAALAkAgBSgC4CEiB0UNACAFKALkISAHQQN0QQgQ4oCAgAALIAVB4McAaiSAgICAAA8LQQggJRCVgYCAAAALIAIgBEHwlsCAABCdgYCAAAALQQggIBCVgYCAAAALIBAgBxCVgYCAAAALQQhBgAEQloGAgAAAC0EIICUQlYGAgAAACyAEIARBwJbAgAAQnYGAgAAAC0EIICUQlYGAgAAACyAEIARB0JbAgAAQnYGAgAAACyADIAcQlYGAgAAACyAaIBpB4JbAgAAQnYGAgAAACyAaIBpBkI3AgAAQnYGAgAAACyAHID0QlYGAgAAACyABIAFB8I3AgAAQnYGAgAAACyABIAFBgJjAgAAQnYGAgAAAC0EIIAsQlYGAgAAAC0EIIAsQlYGAgAAAC0H8mcCAAEEcQciawIAAEKqBgIAAAAsgECAHEJWBgIAAAAsgASABQYCYwIAAEJ2BgIAAAAtBCCALEJWBgIAAAAsgByALEJWBgIAAAAtBsIvAgAAQrIGAgAAACyAHIAdBsIzAgAAQnYGAgAAAC0Gwi8CAABCsgYCAAAALIAcgB0GwjMCAABCdgYCAAAALQbCLwIAAEKyBgIAAAAsgByAHQbCMwIAAEJ2BgIAAAAtBsIvAgAAQrIGAgAAACyAHIAdBsIzAgAAQnYGAgAAAC0Gwi8CAABCsgYCAAAALIAcgB0GwjMCAABCdgYCAAAALQbCLwIAAEKyBgIAAAAsgByAHQbCMwIAAEJ2BgIAAAAtBsIvAgAAQrIGAgAAACyAHIAdBsIzAgAAQnYGAgAAAC0Gwi8CAABCsgYCAAAALIAcgB0GwjMCAABCdgYCAAAALQbCLwIAAEKyBgIAAAAsgByAHQbCMwIAAEJ2BgIAAAAsgCUHIBUG4msCAABCdgYCAAAALIAdByAVBqJrAgAAQnYGAgAAAC0EIQcAsEJWBgIAAAAsgB0HkAkHcmMCAABCdgYCAAAALQQAhCQsgCSAGEJWBgIAAAAtBACEJCyAJIAcQlYGAgAAAC+QIAwN/A34DfwJAIAFBIUkNAANAAkAgAw0AIAAgASAEEMuAgIAADwsgACABQQN2IgVBOGxqIQYgACAFQQV0aiEHAkACQCABQcAASQ0AIAAgByAGIAUgBBDJgICAACEFDAELIAAgBiAHIAApAwAiCEI/h0IBiCAIhSIIIAcpAwAiCUI/h0IBiCAJhSIJUyIFIAkgBikDACIKQj+HQgGIIAqFIgpTcxsgBSAIIApTcxshBQsgA0F/aiEDIAUgAGshBQJAAkACQAJAAkAgAg0AIAAgBWopAwAhCCAAKQMAIQkMAQsgACkDACEJIAIpAwAiCEI/h0IBiCAIhSAAIAVqIgYpAwAiCEI/h0IBiCAIhVMNACAAIAg3AwAgBiAJNwMAIABBCGohCyAAKQMAIghCP4dCAYggCIUhCSAAKQMIIQpBACEGAkACQCAAQRBqIgUgACABQQN0aiIMQXhqIg1JDQAgCyEHDAELQQAhBgNAIAVBeGogCyAGQQN0aiIHKQMANwMAIAcgBSkDACIINwMAIAUgCyAGIAkgCCAIQj+HQgGIhVlqIgZBA3RqIgcpAwA3AwAgByAFQQhqKQMAIgg3AwAgBiAJIAggCEI/h0IBiIVZaiEGIAVBEGoiBSANSQ0ACyAFQXhqIQcLAkAgBSAMRg0AA0AgByALIAZBA3RqIg0pAwA3AwAgDSAFIgcpAwAiCDcDACAGIAkgCCAIQj+HQgGIhVlqIQYgB0EIaiIFIAxHDQALIAVBeGohBwsgByALIAZBA3RqIgUpAwA3AwAgBSAKNwMAIAYgCSAKQj+HQgGIIAqFWWoiBSABTw0BIAApAwAhCCAAIAAgBUEDdGoiBikDADcDACAGIAg3AwAgASAFQQFqIgVrIQEgACAFQQN0aiEAQQAhAgwDCyAAIAg3AwAgACAFaiAJNwMAIABBCGohCyAAKQMAIghCP4dCAYggCIUhCSAAKQMIIQpBACEGAkACQCAAQRBqIgUgACABQQN0aiIMQXhqIg1JDQAgCyEHDAELQQAhBgNAIAVBeGogCyAGQQN0aiIHKQMANwMAIAcgBSkDACIINwMAIAUgCyAGIAggCEI/h0IBiIUgCVNqIgZBA3RqIgcpAwA3AwAgByAFQQhqKQMAIgg3AwAgBiAIIAhCP4dCAYiFIAlTaiEGIAVBEGoiBSANSQ0ACyAFQXhqIQcLAkAgBSAMRg0AA0AgByALIAZBA3RqIg0pAwA3AwAgDSAFIgcpAwAiCDcDACAGIAggCEI/h0IBiIUgCVNqIQYgB0EIaiIFIAxHDQALIAVBeGohBwsgByALIAZBA3RqIgUpAwA3AwAgBSAKNwMAIAYgCkI/h0IBiCAKhSAJU2oiBSABSQ0BCwALIAApAwAhCCAAIAAgBUEDdGoiBikDADcDACAGIAg3AwAgACAFIAIgAyAEELOAgIAAIAEgBUF/c2ohASAGQQhqIQAgBiECCyABQSFPDQALCyAAIAEgBBDAgICAAAvNBwEJfwJAIAFBIUkNAANAAkAgAw0AIAAgASAEEMyAgIAADwsgACABQQN2IgVBHGxqIQYgACAFQQR0aiEHAkACQCABQcAASQ0AIAAgByAGIAUgBBDKgICAACEFDAELIAAgBiAHIAAoAgAiBSAHKAIAIghJIgkgCCAGKAIAIgpJcxsgCSAFIApJcxshBQsgA0F/aiEDIAUgAGshBQJAAkACQAJAAkAgAg0AIAAgBWooAgAhBiAAKAIAIQcMAQsgACgCACEHIAIoAgAgACAFaiIIKAIAIgZJDQAgACAGNgIAIAggBzYCACAAQQRqIQggACgCACEJIAAoAgQhAkEAIQYCQAJAIABBCGoiBSAAIAFBAnRqIgtBfGoiDEkNACAIIQcMAQtBACEGA0AgBUF8aiAIIAZBAnRqIgcoAgA2AgAgByAFKAIAIgo2AgAgBSAIIAYgCSAKT2oiBkECdGoiBygCADYCACAHIAVBBGooAgAiCjYCACAGIAkgCk9qIQYgBUEIaiIFIAxJDQALIAVBfGohBwsCQCAFIAtGDQADQCAHIAggBkECdGoiCigCADYCACAKIAUiBygCACIFNgIAIAYgCSAFT2ohBiAHQQRqIgUgC0cNAAsgBUF8aiEHCyAHIAggBkECdGoiBSgCADYCACAFIAI2AgAgBiAJIAJPaiIFIAFPDQEgACgCACEGIAAgACAFQQJ0aiIHKAIANgIAIAcgBjYCACABIAVBAWoiBWshASAAIAVBAnRqIQBBACECDAMLIAAgBjYCACAAIAVqIAc2AgAgAEEEaiEIIAAoAgAhCSAAKAIEIQ1BACEGAkACQCAAQQhqIgUgACABQQJ0aiILQXxqIgxJDQAgCCEHDAELQQAhBgNAIAVBfGogCCAGQQJ0aiIHKAIANgIAIAcgBSgCACIKNgIAIAUgCCAGIAogCUlqIgZBAnRqIgcoAgA2AgAgByAFQQRqKAIAIgo2AgAgBiAKIAlJaiEGIAVBCGoiBSAMSQ0ACyAFQXxqIQcLAkAgBSALRg0AA0AgByAIIAZBAnRqIgooAgA2AgAgCiAFIgcoAgAiBTYCACAGIAUgCUlqIQYgB0EEaiIFIAtHDQALIAVBfGohBwsgByAIIAZBAnRqIgUoAgA2AgAgBSANNgIAIAYgDSAJSWoiBSABSQ0BCwALIAAoAgAhByAAIAAgBUECdGoiBigCADYCACAGIAc2AgAgACAFIAIgAyAEELSAgIAAIAEgBUF/c2ohASAGQQRqIQAgBiECCyABQSFPDQALCyAAIAEgBBDBgICAAAvIAQEBfyOAgICAAEEQayIFJICAgIAAAkAgBA0AQQBBABCVgYCAAAALAkAgAiABaiIBIAJPDQBBAEEAEJWBgIAAAAsgBUEEaiAAKAIAIgIgACgCBCABIAJBAXQiAiABIAJLGyICQQhBBEEBIARBgQhJGyAEQQFGGyIBIAIgAUsbIgIgAyAEELaAgIAAAkAgBSgCBEEBRw0AIAUoAgggBSgCDBCVgYCAAAALIAUoAgghBCAAIAI2AgAgACAENgIEIAVBEGokgICAgAALtgECAn8BfkEBIQZBBCEHAkACQCAFrSADrX4iCEIgiKdFDQBBACEDDAELAkAgCKciA0GAgICAeCAEa00NAEEAIQMMAQsCQAJAAkACQCABRQ0AIAIgBSABbCAEIAMQ44CAgAAhBwwBCwJAIAMNACAEIQcMAgsQ5YCAgAAgAyAEEOGAgIAAIQcLIAcNACAAIAQ2AgQMAQsgACAHNgIEQQAhBgtBCCEHCyAAIAdqIAM2AgAgACAGNgIAC38BA38jgICAgABBEGsiASSAgICAACABQQRqIAAoAgAiAiAAKAIEIAJBAXQiAkEEIAJBBEsbIgJBBEEEELaAgIAAAkAgASgCBEEBRw0AIAEoAgggASgCDBCVgYCAAAALIAEoAgghAyAAIAI2AgAgACADNgIEIAFBEGokgICAgAALfwEDfyOAgICAAEEQayIBJICAgIAAIAFBBGogACgCACICIAAoAgQgAkEBdCICQQQgAkEESxsiAkEEQQwQtoCAgAACQCABKAIEQQFHDQAgASgCCCABKAIMEJWBgIAAAAsgASgCCCEDIAAgAjYCACAAIAM2AgQgAUEQaiSAgICAAAt/AQN/I4CAgIAAQRBrIgEkgICAgAAgAUEEaiAAKAIAIgIgACgCBCACQQF0IgJBBCACQQRLGyICQQhBCBC2gICAAAJAIAEoAgRBAUcNACABKAIIIAEoAgwQlYGAgAAACyABKAIIIQMgACACNgIAIAAgAzYCBCABQRBqJICAgIAAC+gBAQd/AkAgACgCACIBKAIQIgJFDQAgASgCDCEDQQAhBANAAkAgAyAEQQxsaiIFKAIIIgZFDQAgBSgCBCEAA0ACQCAAKAIAIgdFDQAgAEEEaigCACAHQQN0QQgQ4oCAgAALIABBDGohACAGQX9qIgYNAAsLAkAgBSgCACIARQ0AIAUoAgQgAEEMbEEEEOKAgIAACyAEQQFqIgQgAkcNAAsLAkAgASgCCCIARQ0AIAEoAgwgAEEMbEEEEOKAgIAACwJAIAFBf0YNACABIAEoAgRBf2oiADYCBCAADQAgAUEUQQQQ4oCAgAALC94+ChF/AXwKfwF8A38BfAl/AXwDfwF8I4CAgIAAQcABayIGJICAgIAAIAYgAkF/aiIHNgIIIAYgAyAEQQJ0aiIINgJMIAYgAzYCSCAGQgA3AzAgBkIANwMYIAJBA3QhCSAGQQxqIAZBGGoQhoCAgABBACEKAkACQCACQf////8ASw0AIAYoAhAhCyAGKAIUIQwCQAJAIAINAEEIIQ0MAQsQ5YCAgABBCCEKIAlBCBDkgICAACINRQ0BCyAGIAI2AiAgBiANNgIcIAYgAjYCGCAGQdwAaiAGQRhqIAIQgYCAgAAgB0EDdCEOIAZB6ABqIAZB3ABqEICAgIAAQQAhCQJAIAdB/////wFLDQAgDkH4////B0sNAEEIIQ9BACEJAkAgB0UNABDlgICAAEEIIQkgDkEIEOGAgIAAIg9FDQEgDyEJAkAgB0EBRg0AIAJBfmoiDUEHcSEKIA8hCQJAIAJBfWpBB0kNACANQXhxIQ0gDyEJA0AgCUKAgICAgICA+D83AwAgCUE4akKAgICAgICA+D83AwAgCUEwakKAgICAgICA+D83AwAgCUEoakKAgICAgICA+D83AwAgCUEgakKAgICAgICA+D83AwAgCUEYakKAgICAgICA+D83AwAgCUEQakKAgICAgICA+D83AwAgCUEIakKAgICAgICA+D83AwAgCUHAAGohCSANQXhqIg0NAAsgCkUNAQsDQCAJQoCAgICAgID4PzcDACAJQQhqIQkgCkF/aiIKDQALCyAJQoCAgICAgID4PzcDACAHIQkLIAwgCSAFGyIQIAJBf2pB/////wNxIgkgECAJSRshESALIA8gBRsiEkF4aiETIBBBfHEhFCAQQQNxIRVBCkEHIAUbIglBCWohFkSamZmZmZnZPyAJuKMhFyACQQxsIRggASACQQJ0aiEZIAZBqAFqQQhqIRogASgCACEbIAZB6ABqQQhqIRwgBkHcAGpBCGohHSAGQegAakEEaiEeIAZB3ABqQQRqIR8gAkGq1arVAEshIEEAISECQAJAA0ACQAJAAkAgIUEFSQ0ARJqZmZmZmck/ISIgHiEjIBwhJCAhQXZqQQVJDQIgFyEiDAELIAZCmrPmzJmz5uQ/NwM4IAZCmrPmzJmz5tw/NwMwIAZCmrPmzJmz5tw/NwMoIAZCuL2U3J6Krt8/NwMgIAZCuL2U3J6Kru8/NwMYIAZBGGogIUEDdGorAwBEMzMzMzMz4z+iISILIB8hIyAdISQLIAYgITYCdCAhIBsoAhAiCU8NAiAGIBsoAgwgIUEMbGoiCSgCCCINNgJ4AkACQAJAIA1FDQAgBiAJKAIEKAIIIiU2AnxEAAAAAAAAAIAhJgJAIBBFDQBBACEKAkAgEEEESQ0AIBIhCQNAICYgCSsDAKAgCUEIaisDAKAgCUEQaisDAKAgCUEYaisDAKAhJiAJQSBqIQkgFCAKQQRqIgpHDQALIBVFDQELIBIgCkEDdGohCSAVIQoDQCAmIAkrAwCgISYgCUEIaiEJIApBf2oiCg0ACwsgJUEDdCEnAkACQCAlDQAgBkEANgKIASAGQoCAgICAATcCgAFBCCEoICEhCkEIISkMAQsQ5YCAgAAgJ0EIEOSAgIAAIihFDQUgBiAlNgKIASAGICg2AoQBIAYgJTYCgAEQ5YCAgAAgJ0EIEOSAgIAAIilFDQMgBigCdCEKCyAhQQFqISogJiANuKIhJiAGICU2ApQBIAYgKTYCkAEgBiAlNgKMAUEAIStBACEFDAELQQBBAEGYm8CAABCdgYCAAAALA0ACQAJAAkACQAJAAkAgK0UNACArICxGDQAgKyEJDAELIAUgESAFIBFLGyEtIAEgBUECdGohCSATIAVBA3RqIQ0DQCAtIAVGDQIgCiAJKAIAIi4oAhAiL08NAyAJQQRqIQkgDUEIaiENIAVBAWohBSAuKAIMIApBDGxqIi4oAggiL0UNAAsgLigCBCIJIC9BDGxqISwgDSsDACEwCyAJQQxqISsgCSgCCCINICUgDSAlSRsiDUUNBCAJKAIEITFBACEuIA1BAUYNAyANQQFxITIgDUH+////AHEhL0EAIS4gMSENICghCQNAIAkgCSsDACAwIA0rAwCioDkDACAJQQhqIi0gLSsDACAwIA1BCGorAwCioDkDACANQRBqIQ0gCUEQaiEJIC8gLkECaiIuRw0ADAMLCwJAICVFDQAgKCEJAkAgJ0F4aiIFQRhxQRhGDQBBACAFQQN2QQFqQQNxayENICghCQNAIAkgCSsDACAmozkDACAJQQhqIQkgDUEBaiINDQALCyAFQRhJDQAgKCAnaiEFA0AgCSAJKwMAICajOQMAIAlBCGoiDSANKwMAICajOQMAIAlBEGoiDSANKwMAICajOQMAIAlBGGoiDSANKwMAICajOQMAIAlBIGoiCSAFRw0ACwtBACEsQQAhLgNAAkACQAJAAkACQAJAAkACQCAsRQ0AICwgMUYNACAsIQkMAQsgLiARIC4gEUsbIS0gASAuQQJ0aiEJIBMgLkEDdGohDQNAIC0gLkYNAiAKIAkoAgAiBSgCECIvTw0DIAlBBGohCSANQQhqIQ0gLkEBaiEuIAUoAgwgCkEMbGoiBSgCCCIvRQ0ACyAFKAIEIgkgL0EMbGohMSANKwMAITALIAlBDGohLCAJKAIIIg0gJSANICVJGyINRQ0GIAkoAgQhMkEAIS0gDUEBRg0FIA1BAXEhMyANQf7///8AcSErQQAhLSAyIQ0gKCEFICkhCQNAIAkgCSsDACAwIA0rAwAgBSsDAKEiNCA0oqKgOQMAIAlBCGoiLyAvKwMAIDAgDUEIaisDACAFQQhqKwMAoSI0IDSioqA5AwAgDUEQaiENIAVBEGohBSAJQRBqIQkgKyAtQQJqIi1HDQAMBQsLAkACQCAlRQ0AICkhCQJAICdBeGoiCkEIcQ0AIClEAAAAAAAA8D9EAAAAAAAA8D8gKSsDACAmo58iMKMgMES7vdfZ33zbPWMbOQMAIClBCGohCQsCQCAKRQ0AICkgJ2ohDQNAIAlEAAAAAAAA8D9EAAAAAAAA8D8gCSsDACAmo58iMKMgMES7vdfZ33zbPWMbOQMAIAlBCGoiCkQAAAAAAADwP0QAAAAAAADwPyAKKwMAICajnyIwoyAwRLu919nffNs9Yxs5AwAgCUEQaiIJIA1HDQALCxDlgICAACAnQQgQ5ICAgAAiCQ0BQQggJxCVgYCAAAALQQghCQsgBiAlNgKgASAGIAk2ApwBIAYgJTYCmAEgBiAZNgIcIAYgATYCGCAGIAZB+ABqNgI0IAYgBkGMAWo2AjAgBiAGQYABajYCLCAGIAZBmAFqNgIoIAYgBkH0AGo2AiQgBiAGQfwAajYCIEEAIQkgIA0BAkACQCACDQBBBCEKDAELEOWAgIAAQQQhCSAYQQQQ4YCAgAAiCkUNAgsgBkEANgKwASAGIAo2AqwBIAYgAjYCqAEgBkEANgK4ASAGIBo2ArQBIAYgCjYCvAEgBkEYaiAGQbQBahCtgICAACAGKAKoASEzIAYoAqwBITEgBigCsAEhJwJAIAYoApgBIglFDQAgBigCnAEgCUEDdEEIEOKAgIAACwJAIAYoAowBIglFDQAgBigCkAEgCUEDdEEIEOKAgIAACwJAIAYoAoABIglFDQAgBigChAEgCUEDdEEIEOKAgIAAC0EAISwCQAJAAkADQCAsICdGDQEgLCAkKAIAIglPDQIgLEEBaiEyIDEgLEEMbCIJaiEpICMoAgAgCWohKEEAISUDQAJAAkAgMSAlQQxsaiINKAIIIgkgKSgCCCIKIAkgCkkbIgkNAEQAAAAAAAAAgCEmDAELIA0oAgQhLSApKAIEIS8gCUEDcSEFAkACQCAJQQRPDQBBACEuRAAAAAAAAACAISYMAQsgCUF8cSErRAAAAAAAAACAISZBACEJQQAhLgNAICYgLyAJaiIKKwMAIC0gCWoiDSsDAKKgIApBCGorAwAgDUEIaisDAKKgIApBEGorAwAgDUEQaisDAKKgIApBGGorAwAgDUEYaisDAKKgISYgCUEgaiEJICsgLkEEaiIuRw0ACyAFRQ0BCyAvIC5BA3QiCmohCSAtIApqIQoDQCAmIAkrAwAgCisDAKKgISYgCUEIaiEJIApBCGohCiAFQX9qIgUNAAsLICUgKCgCCCIJTw0EICgoAgQgJUEDdGoiCSAiICaiIAkrAwCgOQMAAkAgJSAsTw0AICUgJSAsSWoiJSAsTQ0BCwsgMiEsIDIgAkcNAAsgMSEJDAULICcgJ0GYnMCAABCdgYCAAAALICwgCUGonMCAABCdgYCAAAALICUgCUG4nMCAABCdgYCAAAALIAogL0H4msCAABCdgYCAAAALIAkgGBCVgYCAAAALA0ACQCAJKAIAIgpFDQAgCUEEaigCACAKQQN0QQgQ4oCAgAALIAlBDGohCSAnQX9qIicNAAsCQCAzRQ0AIDEgM0EMbEEEEOKAgIAACyAhIBZHIQkgKiEhIAkNCEEAIQogBigCYCEsIAYoAmQhMSAGKAJwISggBigCbCElDA0LIDNFDQELICkgLUEDdCIJaiINIA0rAwAgMCAyIAlqKwMAICggCWorAwChIjQgNKKioDkDAAwACwsgCiAvQfiawIAAEJ2BgIAAAAsgMkUNAQsgKCAuQQN0IglqIg0gDSsDACAwIDEgCWorAwCioDkDAAwACwsLQQggJxCVgYCAAAALQQggJxCVgYCAAAALICEgCUGIm8CAABCdgYCAAAALIAkgDhCVgYCAAAALIAogCRCVgYCAAAALAkACQAJAAkACQAJAAkACQAJAAkADQCAKIChGDQEgJSAKQQxsIglqIS4gCiAxTw0CIApBAWohKSAsIAlqIQ1BACEJA0AgCiAuKAIIIgVPDQQgCSAlIAlBDGwiLWoiBSgCCCIvTw0GIAkgDSgCCCIvTw0HRAAAAAAAAAAAIC4oAgQiLyAKQQN0IitqKwMAIAUoAgQgCUEDdCIFaisDAKAgLyAFaisDACImICagoSImICYgJmIbIiZEAAAAAAAAAAAgJkQAAAAAAAAAAGQbmhCzgYCAACEmIA0oAgQgBWoiLyAmRAAAAAAAANA/oiAvKwMARAAAAAAAAOg/oqA5AwAgCSANKAIIIi9PDQggCiAsIC1qIi0oAggiL08NCSAtKAIEICtqIA0oAgQgBWorAwA5AwACQCAJIApPDQAgCSAJIApJaiIJIApNDQELCyApIQogKSACRg0KDAALCyAoIChBqJvAgAAQnYGAgAAACyAKIC4oAggiBUkNAQsgCiAFQbibwIAAEJ2BgIAAAAtBACEvQQAhCSAlKAIIDQQLIAkgL0HIm8CAABCdgYCAAAALIAkgL0Hom8CAABCdgYCAAAALIAkgL0H4m8CAABCdgYCAAAALIAogL0GInMCAABCdgYCAAAALIAogMUHYm8CAABCdgYCAAAALIAYgBigCZDYCWCAGIAYpAlw3A1ACQCAHRQ0AIA8gDkEIEOKAgIAACyAlIQkDQAJAIAkoAgAiCkUNACAJQQRqKAIAIApBA3RBCBDigICAAAsgCUEMaiEJIChBf2oiKA0ACwJAIAYoAmgiCUUNACAlIAlBDGxBBBDigICAAAsgBigCCCIsQQFqIg1BA3QhCkEAIQUCQAJAAkACQAJAAkACQAJAIA1B/////wFLDQAgCkH4////B0sNAEEAIQkCQAJAIAoNAEEIISUgLCErQQAhJwwBCxDlgICAAEEIIQUgCkEIEOGAgIAAIiVFDQEgBigCCCErIA0hJwsCQAJAAkAgDUUNACAMICsgDCArSRsiKEF8cSEtIChBA3EhKSAEuCEiQQAhCSAoQQRJITEDQCAJIi8gBigCWCIJTw0DICsgBigCVCAvQQxsaiIJKAIIIgpLDQICQAJAICgNAEQAAAAAAAAAgCEmDAELIAkoAgQhLgJAAkAgMUUNAEEAIQVEAAAAAAAAAIAhJgwBC0QAAAAAAAAAgCEmQQAhCUEAIQUDQCAmIC4gCWoiCisDACALIAlqIg0rAwCioCAKQQhqKwMAIA1BCGorAwCioCAKQRBqKwMAIA1BEGorAwCioCAKQRhqKwMAIA1BGGorAwCioCEmIAlBIGohCSAtIAVBBGoiBUcNAAsgKUUNAQsgLiAFQQN0IgpqIQkgCyAKaiEKICkhDQNAICYgCSsDACAKKwMAoqAhJiAJQQhqIQkgCkEIaiEKIA1Bf2oiDQ0ACwsgL0EBaiEJICUgL0EDdGogJiAiozkDACAvICxHDQALCyAGICU2AoQBIAYgJzYCgAEgBiAJNgKIAQJAICsgCUsNAAJAAkAgDCArIAwgK0kbIgkNAEQAAAAAAAAAgCEmDAELIAlBA3EhBQJAAkAgCUEETw0AQQAhLkQAAAAAAAAAgCEmDAELIAlBfHEhLUQAAAAAAAAAgCEmQQAhCUEAIS4DQCAmICUgCWoiCisDACALIAlqIg0rAwCioCAKQQhqKwMAIA1BCGorAwCioCAKQRBqKwMAIA1BEGorAwCioCAKQRhqKwMAIA1BGGorAwCioCEmIAlBIGohCSAtIC5BBGoiLkcNAAsgBUUNAQsgJSAuQQN0IgpqIQkgCyAKaiEKA0AgJiAJKwMAIAorAwCioCEmIAlBCGohCSAKQQhqIQogBUF/aiIFDQALCyAGICYgBLijOQNoICtBA3QhLEEAIQkCQCArQf////8BSw0AICxB+P///wdLDQACQAJAICwNAEEIIQ1BACEFDAELEOWAgIAAQQghCSAsQQgQ4YCAgAAiDUUNASArIQULAkACQCArRQ0AQQAhCSANIQoDQCAMIAlGDQIgCiALKwMAnzkDACAKQQhqIQogC0EIaiELICsgCUEBaiIJRw0ACwsgBiArNgKUASAGIA02ApABIAYgBTYCjAECQCAGKAIIIiVFDQBBACEvA0AgLyIJQQFqIS8gCUEMbCEtQQAhCgJAAkACQAJAA0AgCSAGKAJYIg1PDQEgCiAGKAJUIC1qIg0oAggiBU8NAiAJIAYoAogBIgVPDQMCQCAJIAYoApQBIgVPDQAgDSgCBCAKQQN0Ig1qIgUgBSsDACAGKAKEASIFIAlBA3QiLmorAwChIAUgDWorAwChIAYrA2igIAYoApABIgUgLmorAwCiIAUgDWorAwCiOQMAIAogCU8NBSAKIAogCUlqIgogCU0NAQwFCwsgCSAFQaiewIAAEJ2BgIAAAAsgCSANQfidwIAAEJ2BgIAAAAsgCiAFQYiewIAAEJ2BgIAAAAsgCSAFQZiewIAAEJ2BgIAAAAsgLyAlRw0ACyAGKAJUIi1BBGohCkQAAAAAAAAAgCEmQQAhDSAGKAJYIQVBACEJA0AgBSAJRg0JIAkgCkEEaigCACIuTw0IICYgCigCACANaisDAKAhJiAKQQxqIQogDUEIaiENICUgCUEBaiIJRw0ACyAtQQRqIQkgJUEMbCEFICZEmpmZmZmZuT+iICW4oyEmQQAhDUEAIQoDQCAKIAlBBGooAgAiLk8NCiAJKAIAIA1qIi4gJiAuKwMAoDkDACAJQQxqIQkgDUEIaiENIApBAWohCiAFQXRqIgUNAAsLIAYgKzYCMCAGQQA2AiwgBiAGQYwBajYCKCAGIAZB6ABqNgIkIAYgBkGAAWo2AiAgBiAGQQhqNgIcIAYgBkHQAGo2AhhBACEKQQghCQJAAkAgLEUNABDlgICAACAsQQgQ4YCAgAAiCUUNASArIQoLIAZBADYCsAEgBiAJNgKsASAGIAo2AqgBIAZBADYCuAEgBiAGQbABajYCtAEgBiAJNgK8ASAGQRhqIAZBtAFqEKCAgIAAIAYgBigCsAEiITYCoAEgBiAGKQKoATcDmAEgIUUNCyAGKAJYIQcgBigCVCECIAYoApwBITJBACEsQQAhEQJAA0ACQAJAICwgB0YNACAsQQFqIQEgEUEDcSEkIAIgLEEMbGohKCAsQQN0IiNBYHEhFEEAIS8CQAJAA0ACQAJAIC8gKCgCCCIJTw0AIC8gAiAvQQxsaiIJKAIIIilNDQFBACAvIClBqJ3AgAAQnIGAgAAACyAvIAlBmJ3AgAAQnYGAgAAACyAoKAIEIisgL0EDdCIxaiInKwMAISIgCSgCBCEtAkACQCAvDQBEAAAAAAAAAIAhJgwBCyAvQQNxIQUCQAJAIC9BBE8NAEEAIS5EAAAAAAAAAIAhJgwBCyAvQXxxISVEAAAAAAAAAIAhJkEAIQlBACEuA0AgJiArIAlqIgorAwAgLSAJaiINKwMAoqAgCkEIaisDACANQQhqKwMAoqAgCkEQaisDACANQRBqKwMAoqAgCkEYaisDACANQRhqKwMAoqAhJiAJQSBqIQkgJSAuQQRqIi5HDQALIAVFDQELICsgLkEDdCIKaiEJIC0gCmohCgNAICYgCSsDACAKKwMAoqAhJiAJQQhqIQkgCkEIaiEKIAVBf2oiBQ0ACwsgIiAmoSEmAkACQAJAICwgL0cNACAmRAAAAAAAAAAAZQ0CICsgI2ogJp85AwAMAQsgLyApTw0DICcgJiAtIDFqKwMAozkDAAsgLyAsTw0FIC8gLyAsSWoiLyAsTQ0BDAULCyAEQQN0IQlBACEKIARB/////wBLDQECQAJAIAQNAEEIIQ0MAQsQ5YCAgABBCCEKIAlBCBDkgICAACINRQ0CCyAAIAQ2AgggACANNgIEIAAgBDYCAAJAIAYoApgBIglFDQAgMiAJQQN0QQgQ4oCAgAALAkAgBigCjAEiCUUNACAGKAKQASAJQQN0QQgQ4oCAgAALAkAgBigCgAEiCUUNACAGKAKEASAJQQN0QQgQ4oCAgAALAkAgBigCWCIKRQ0AIAYoAlQhCQNAAkAgCSgCACINRQ0AIAlBBGooAgAgDUEDdEEIEOKAgIAACyAJQQxqIQkgCkF/aiIKDQALCyAGKAJQIglFDRIgBigCVCAJQQxsQQQQ4oCAgAAMEgsgLyApQbidwIAAEJ2BgIAAAAsgCiAJEJWBgIAAAAsgByAHQYidwIAAEJ2BgIAAAAsCQCAsICgoAggiLUsNACAoKAIEIS4CQAJAICwNAEQAAAAAAAAAgCEmDAELAkACQCAsQQRPDQBBACEFRAAAAAAAAACAISYMAQsgLEEDcSEvRAAAAAAAAACAISZBACEJQQAhBQNAICYgLiAJaiIKKwMAIDIgCWoiDSsDAKKgIApBCGorAwAgDUEIaisDAKKgIApBEGorAwAgDUEQaisDAKKgIApBGGorAwAgDUEYaisDAKKgISYgBUEEaiEFIBQgCUEgaiIJRw0ACyAvRQ0BCyAuIAVBA3QiCmohCSAyIApqIQoDQCAmIAkrAwAgCisDAKKgISYgCUEIaiEJIApBCGohCiAkQX9qIiQNAAsLICwgLU8NAiAyICNqIgkgCSsDACAmoSAuICNqKwMAozkDACARQQFqIREgASEsIAEgIUYNDQwBCwtBACAsIC1B+JzAgAAQnIGAgAAACyAsIC1B6JzAgAAQnYGAgAAAC0EIICwQlYGAgAAACyAMIAxBgJHAgAAQnYGAgAAACyAJICwQlYGAgAAAC0EAICsgCUG4nsCAABCcgYCAAAALQQAgKyAKQZCSwIAAEJyBgIAAAAsgLyAJQYCSwIAAEJ2BgIAAAAsgBSAKEJWBgIAAAAsgCSAuQeidwIAAEJ2BgIAAAAsgBSAFQdidwIAAEJ2BgIAAAAsgCiAuQcidwIAAEJ2BgIAAAAsCQCAhQX9qIgUgIUEMbCACakF8aiIvKAIAIglPDQADQCAyIAVBA3QiCWoiLiAuKwMAIAIgBUEMbGoiLSgCBCAJaisDAKM5AwAgBUUNAkEAIQlBACEKAkACQANAIAogLygCACINTw0BIDIgCWoiDSANKwMAIC0oAgQgCWorAwAgLisDAKKhOQMAIAlBCGohCSAFIApBAWoiCkYNAgwACwsgCiANQdicwIAAEJ2BgIAAAAsgBUF/aiIFIC1BfGoiLygCACIJSQ0ACwsgBSAJQcicwIAAEJ2BgIAAAAtBACEJIAZBADYCXCAGIAg2AhwgBiADNgIYIARBA3QhCiAGIAZBjAFqNgIoIAYgBkGYAWo2AiQgBiAGQdwAajYCICAEQf////8ASw0BQQghDQJAIARFDQAQ5YCAgABBCCEJIApBCBDhgICAACINRQ0CCyAGQQA2ArABIAYgDTYCrAEgBiAENgKoASAGQQA2ArgBIAYgBkGwAWo2ArQBIAYgDTYCvAEgBkEYaiAGQbQBahCwgICAACAAIAYoArABNgIIIAAgBikCqAE3AgACQCAGKAKYASIJRQ0AIAYoApwBIAlBA3RBCBDigICAAAsCQCAGKAKMASIJRQ0AIAYoApABIAlBA3RBCBDigICAAAsCQCAGKAKAASIJRQ0AIAYoAoQBIAlBA3RBCBDigICAAAsCQCAGKAJYIgpFDQAgBigCVCEJA0ACQCAJKAIAIg1FDQAgCUEEaigCACANQQN0QQgQ4oCAgAALIAlBDGohCSAKQX9qIgoNAAsLIAYoAlAiCUUNACAGKAJUIAlBDGxBBBDigICAAAsCQCAGKAIMIglFDQAgBigCECAJQQN0QQgQ4oCAgAALIAZBwAFqJICAgIAADwsgCSAKEJWBgIAAAAucBgEKfyOAgICAAEEgayIBJICAgIAAAkBBACAAKAIAEYCAgIAAgICAgAAiAkUNAAJAAkAgAigCACIAQf////8HTw0AIAIgAEEBajYCACABIAJBCGopAgA3AggCQAJAIAFBCGpBARCagICAACIDDQBBACEEDAELIAEgAzYCEAJAAkAgASgCDA0AAkBBAC0AzKrAgABBAUYNAEGwqsCAAEEAEMaAgIAAGgtBACgCsKrAgAANBEEAQX82ArCqwIAAAkBBACgCvKrAgAANACABQRRqIAMoAgwiACAAIAMoAhBBDGxqEIeAgIAAAkBBACgCvKrAgAAiBUUNAEEAKAK4qsCAACEAA0ACQCAAKAIAIgZFDQAgAEEEaigCACAGQQJ0QQQQ4oCAgAALIABBDGohACAFQX9qIgUNAAsLAkBBACgCtKrAgAAiAEUNAEEAKAK4qsCAACAAQQxsQQQQ4oCAgAALQQAgASgCHDYCvKrAgABBACABKQIUNwK0qsCAAAtBAEEANgLIqsCAACADKAIMIgAgAygCEEEMbGohBkEAIQRBACEHAkADQAJAAkAgB0UNACAHIAhHDQELA0AgACAGRg0DIABBCGohBSAAQQxqIgkhACAFKAIAIgVFDQALIAlBeGooAgAiByAFQQxsaiEIIAkhAAsgBygCBCEJAkACQAJAIAcoAggiBUEAKALAqsCAACAEa00NAEHAqsCAACAEIAVBCEEIELWAgIAAQQAoAsiqwIAAIQQMAQsgBUUNAQsCQCAFQQN0IgpFDQBBACgCxKrAgAAgBEEDdGogCSAK/AoAAAtBACgCyKrAgAAhBAsgB0EMaiEHQQAgBCAFaiIENgLIqsCAAAwACwtBAEEAKAKwqsCAAEEBajYCsKrAgAAgAyADKAIAQX9qIgA2AgAgAEUNAQwCCyADIAMoAgBBf2oiADYCAEEAIQQgAA0BCyABQRBqELqAgIAACyACIAIoAgBBf2o2AgAgAUEgaiSAgICAACAEDwtB6J7AgAAQqIGAgAAAC0HYnsCAABCmgYCAAAALQciewIAAEIKBgIAAAAuXAgEGfyABKAIAIQICQAJAQQAgACgCABGAgICAAICAgIAAIgFFDQAgASgCAEUNAUHYnsCAABCmgYCAAAALQciewIAAEIKBgIAAAAsgAUF/NgIAQQAhAwJAIAIgASgCDCIATQ0AIAAhAwJAIAIgAGsiBCABKAIEIABrTQ0AIAFBBGogACAEQQRBBBC1gICAACABKAIMIQMLIAEoAggiBSADQQJ0aiEGAkAgBEECSQ0AAkAgAiAAQX9zakECdCIHRQ0AIAZBACAH/AsACyADIAJqQQJ0IABBAnRrIAVqQXxqIQYgBCADakF/aiEDCyAGQQA2AgAgA0EBaiECIAEoAgBBAWohAwsgASACNgIMIAEgAzYCACABKAIIC/4FBwd/AX4BfwF+An8BfgF/I4CAgIAAQSBrIgIkgICAgAACQAJAQQAgACgCABGAgICAAICAgIAAIgBFDQACQAJAAkAgACgCAA0AIAEoAgghAyABKAIEIQQgASgCACEFIABBfzYCACAAQQhqIQYCQAJAIAAoAhQiB0UNACAEQQJ0IQggAEEYaiAFIAQQz4CAgAAhCSAAKAIMIgogCadxIQEgCUIZiEL/AINCgYKEiJCgwIABfiELIAAoAgghDEEAIQ0CQAJAA0ACQCAMIAFqKQAAIg4gC4UiCUJ/hSAJQv/9+/fv37//fnyDQoCBgoSIkKDAgH+DIglQDQADQAJAIAQgDCAJeqdBA3YgAWogCnFBBHRrIg9BeGooAgBHDQAgBSAPQXRqKAIAIAgQroGAgABFDQQLIAlCf3wgCYMiCVBFDQALCyAOIA5CAYaDQoCBgoSIkKDAgH+DUEUNAiABIA1BCGoiDWogCnEhAQwACwsgD0F8aiIBKAIAIgQgBCgCAEEBaiIENgIAIARFDQcgASgCACEBDAILIAdB/wtNDQAgBhDagICAAAsgAkEEaiADEJuAgIAAEOWAgIAAQRRBBBDhgICAACIBRQ0CIAFBATYCBCABIAIpAgQ3AgggASACKAIMNgIQIARBAnQhDEEAIQMgBEH/////A0sNAyAMQfz///8HSw0DAkACQCAMDQBBBCEHQQAhAwwBCxDlgICAAEEEIQMgDEEEEOGAgIAAIgdFDQQgBCEDCyACQQA2AhwgAiAHNgIYIAIgAzYCFAJAIARFDQACQCAMRQ0AIAcgBSAM/AoAAAsgAiAENgIcCyABQQI2AgAgAiAGIAJBFGogARDQgICAACIENgIQIARFDQAgBCAEKAIAQX9qIgw2AgAgDA0AIAJBEGoQuoCAgAALIAAgACgCAEEBajYCACACQSBqJICAgIAAIAEPC0HYnsCAABCmgYCAAAALQQRBFBCWgYCAAAALIAMgDBCVgYCAAAALQciewIAAEIKBgIAAAAsAC4oJBwV/AX4CfwF+An8BfgF/I4CAgIAAQcAAayIBJICAgIAAAkACQAJAAkACQAJAAkACQEEAIAAoAgARgICAgACAgICAACIARQ0AIAAoAgAiAkH/////B08NASAAIAJBAWo2AgBBACgC8KnAgAAiAkH/////B08NAkEAIAJBAWo2AvCpwIAAQQAoAvipwIAAIQNBACgC/KnAgAAhBAJAQQAtAKiqwIAAQQFGDQBBgKrAgABBABDFgICAABoLQQAoAoCqwIAADQNBAEF/NgKAqsCAAAJAAkBBACgClKrAgAAiBUUNAEGYqsCAACADIAQQz4CAgAAhBkEAIQdBACgCjKrAgAAiCCAGp3EhAiAGQhmIQv8Ag0KBgoSIkKDAgAF+IQkgBEECdCEKQQAoAoiqwIAAIQsCQAJAA0ACQCALIAJqKQAAIgwgCYUiBkJ/hSAGQv/9+/fv37//fnyDQoCBgoSIkKDAgH+DIgZQDQADQAJAIAQgCyAGeqdBA3YgAmogCHFBBHRrIg1BeGooAgBHDQAgAyANQXRqKAIAIAoQroGAgABFDQQLIAZCf3wgBoMiBlBFDQALCyAMIAxCAYaDQoCBgoSIkKDAgH+DUEUNAiACIAdBCGoiB2ogCHEhAgwACwsgDUF8aiIEKAIAIgIgAigCAEEBaiICNgIAIAJFDQogBCgCACECDAILIAVB/wtNDQBBiKrAgAAQ2oCAgAALIAEgACkCFDcCFCABIAAoAggiAjYCHCABIAIgACgCDCILQQxsIgVqNgIgIAEgAUEUajYCJEEEIQICQCALRQ0AEOWAgIAAIAVBBBDhgICAACICRQ0GC0EAIQUgAUEANgIwIAEgAjYCLCABIAs2AiggAUEANgI4IAEgAUEwajYCNCABIAI2AjwgAUEcaiABQTRqEK6AgIAAIAEgASkCKDcDCCABIAEoAjA2AhAQ5YCAgABBFEEEEOGAgIAAIgJFDQYgAkEBNgIEIAIgASkDCDcCCCACIAEoAhA2AhAgBEECdCELIARB/////wNLDQcgC0H8////B0sNBwJAAkAgCw0AQQQhDUEAIQUMAQsQ5YCAgABBBCEFIAtBBBDhgICAACINRQ0IIAQhBQsgAUEANgI8IAEgDTYCOCABIAU2AjQCQCAERQ0AAkAgC0UNACANIAMgC/wKAAALIAEgBDYCPAsgAkECNgIAIAFBiKrAgAAgAUE0aiACENCAgIAAIgQ2AiggBEUNACAEIAQoAgBBf2oiCzYCACALDQAgAUEoahC6gICAAAtBAEEAKAKAqsCAAEEBajYCgKrAgAAgASACNgI0IAIgAigCAEF/aiIENgIAAkAgBA0AIAFBNGoQuoCAgAALQQBBACgC8KnAgABBf2o2AvCpwIAAIAAgACgCAEF/ajYCACABQcAAaiSAgICAAA8LQciewIAAEIKBgIAAAAtB6J7AgAAQqIGAgAAAC0HonsCAABCogYCAAAALQdiewIAAEKaBgIAAAAtBBCAFEJWBgIAAAAtBBEEUEJaBgIAAAAsgBSALEJWBgIAAAAsAC7IfFwh/AX4BfAF+BHwBfwN8AX8BfAF/AXwBfwN8AX8CfAF/AXwBfwF8AX4DfAJ/AX4jgICAgABBgAJrIgMkgICAgAACQAJAAkAgAUECSQ0AIAFBIEsNASABIAFBAXYiBCABQRJJIgUbIQYgASAEayEHIAAgBEEDdGohCCAAIQkDQAJAAkAgBkEMSw0AQQEhCiAGQQhNDQEgCSAJKQM4Igu/IgwgCSkDCCINvyIOIAtCP4dCAYggC4UgDUI/h0IBiCANhVMiChsiDyAJKQMgIgu/IhAgCSkDQCINvyIRIA1CP4dCAYggDYUgC0I/h0IBiCALhVMiEhsiEyAJKQMAIgu/IhQgCSkDGCINvyIVIA1CP4dCAYggDYUgC0I/h0IBiCALhVMiFhsiFyATvSILQj+HQgGIIAuFIBe9IgtCP4dCAYggC4VTIhgbIhkgGb0iC0I/h0IBiCALhSAPvSILQj+HQgGIIAuFUyIaGyIbIAkpAxAiC78iHCAJKQMoIg2/Ih0gDUI/h0IBiCANhSALQj+HQgGIIAuFUyIeGyIfIAkpAzAiC78iICALQj+HQgGIIAuFIB+9IgtCP4dCAYggC4VTIiEbIiIgIr0iC0I/h0IBiCALhSAbvSILQj+HQgGIIAuFUyIjGyIkIBUgFCAWGyIUIA4gDCAKGyIMIAy9IgtCP4dCAYggC4UgFL0iC0I/h0IBiCALhVMiChsiDiAXIBMgGBsiEyATvSILQj+HQgGIIAuFIA69IgtCP4dCAYggC4VTIhYbIhcgF70iC0I/h0IBiCALhSAkvSILQj+HQgGIIAuFUyIYGzkDQCAJICAgHyAhGyIfIB0gHCAeGyIVIBEgECASGyIQIBC9IgtCP4dCAYggC4UgFb0iC0I/h0IBiCALhVMiEhsiESAfvSILQj+HQgGIIAuFIBG9IgtCP4dCAYggC4VTIh4bIhwgGSAPIBobIg8gHL0iC0I/h0IBiCALhSAPvSILQj+HQgGIIAuFUyIaGyIZIBAgFSASGyIVIAwgFCAKGyIUIBW9IgtCP4dCAYggC4UgFL0iC0I/h0IBiCALhVMiChsiDCAZvSILQj+HQgGIIAuFIAy9IgtCP4dCAYggC4VTIhIbOQMAIAkgFyAkIBgbIhcgESAfIB4bIh8gEyAOIBYbIhMgE70iC0I/h0IBiCALhSAfvSILQj+HQgGIIAuFUyIWGyIkICS9IgtCP4dCAYggC4UgF70iC0I/h0IBiCALhVMiGBs5AzggCSAUIBUgChsiFCAPIBwgGhsiDyAPvSILQj+HQgGIIAuFIBS9IgtCP4dCAYggC4VTIgobIg4gIiAbICMbIhsgEyAfIBYbIhMgE70iC0I/h0IBiCALhSAbvSILQj+HQgGIIAuFUyIWGyIfIB+9IgtCP4dCAYggC4UgDr0iC0I/h0IBiCALhVMiGhsiIiAkIBcgGBsiFyAXvSILQj+HQgGIIAuFICK9IgtCP4dCAYggC4VTIhgbOQMwIAkgFyAiIBgbOQMoIAkgDyAUIAobIg8gEyAbIBYbIhMgE70iC0I/h0IBiCALhSAPvSILQj+HQgGIIAuFUyIKGyIXIB8gDiAaGyIbIBu9IgtCP4dCAYggC4UgF70iC0I/h0IBiCALhVMiFhs5AyAgCSAbIBcgFhs5AxggCSAMIBkgEhsiFyATIA8gChsiDyAPvSILQj+HQgGIIAuFIBe9IgtCP4dCAYggC4VTIgobOQMQIAkgDyAXIAobOQMIQQkhCgwBCyAJIAkpA2AiC78iDyAJKQMAIg2/IhMgC0I/h0IBiCALhSANQj+HQgGIIA2FUyIKGzkDACAJIAkpAwgiC78iIiAJKQNQIg2/IiQgDUI/h0IBiCANhSALQj+HQgGIIAuFUyISGzkDUCAJIBMgDyAKGzkDYCAJIAkpA1giC78iDyAJKQMoIg2/IhMgC0I/h0IBiCALhSANQj+HQgGIIA2FUyIKGzkDKCAJIBMgDyAKGyIPIAkpAyAiC78iECAPvSINQj+HQgGIIA2FIAtCP4dCAYggC4VTIgobIhMgCSkDACILvyIcIBO9Ig1CP4dCAYggDYUgC0I/h0IBiCALhVMiFhs5AwAgCSkDUCELIAkgCSkDOCINvyIUIAkpAxgiJb8iDCANQj+HQgGIIA2FICVCP4dCAYggJYVTIhgbIhcgCSkDSCINvyIOIAkpAxAiJb8iFSANQj+HQgGIIA2FICVCP4dCAYggJYVTIhobIhkgF70iDUI/h0IBiCANhSAZvSINQj+HQgGIIA2FUyIeGyIbIAkpA0AiDb8iESAJKQMwIiW/Ih0gDUI/h0IBiCANhSAlQj+HQgGIICWFUyIhGyIfICQgIiASGyIiIB+9Ig1CP4dCAYggDYUgIr0iDUI/h0IBiCANhVMiEhsiJCAbvSINQj+HQgGIIA2FICS9Ig1CP4dCAYggDYVTIiMbOQMIIAkgJCAbICMbOQMQIAkgDCAUIBgbIhsgFSAOIBobIiQgJL0iDUI/h0IBiCANhSAbvSINQj+HQgGIIA2FUyIYGyIUIB0gESAhGyIMIAu/Ih0gCyALQj+HQgGIhSAMvSILQj+HQgGIIAuFUyIaGyIOIA69IgtCP4dCAYggC4UgFL0iC0I/h0IBiCALhVMiIRsiFSAQIA8gChsiDyAJKQNgIgu/IiAgC0I/h0IBiCALhSAPvSILQj+HQgGIIAuFUyIKGyIQIBC9IgtCP4dCAYggC4UgFb0iC0I/h0IBiCALhVMiIxs5A2AgCSAJKQMIIgu/IiYgDiAUICEbIhQgCSkDKCINvyInIBS9IiVCP4dCAYggJYUgDUI/h0IBiCANhVMiIRsiDiAJKQMAIg2/IiggDr0iJUI/h0IBiCAlhSANQj+HQgGIIA2FUyIpGyIRIAtCP4dCAYggC4UgEb0iC0I/h0IBiCALhVMiKhs5AwAgCSkDECELIAkgJyAUICEbIhQgECAVICMbIhUgFb0iDUI/h0IBiCANhSAUvSINQj+HQgGIIA2FUyIhGyIQIBwgEyAWGyITIBkgFyAeGyIXICIgHyASGyIZIBm9Ig1CP4dCAYggDYUgF70iDUI/h0IBiCANhVMiEhsiHyAfvSINQj+HQgGIIA2FIBO9Ig1CP4dCAYggDYVTIhYbIiIgJCAbIBgbIhsgHSAMIBobIiQgJL0iDUI/h0IBiCANhSAbvSINQj+HQgGIIA2FUyIYGyIMICAgDyAKGyIPIA+9Ig1CP4dCAYggDYUgDL0iDUI/h0IBiCANhVMiChsiHCAcvSINQj+HQgGIIA2FICK9Ig1CP4dCAYggDYVTIhobIh0gHb0iDUI/h0IBiCANhSAQvSINQj+HQgGIIA2FUyIeGzkDWCAJIBwgIiAaGyIiIBUgFCAhGyIUIBS9Ig1CP4dCAYggDYUgIr0iDUI/h0IBiCANhVMiGhsiFSAdIBAgHhsiECAQvSINQj+HQgGIIA2FIBW9Ig1CP4dCAYggDYVTIh4bOQNQIAkgJCAbIBgbIhsgHyATIBYbIhMgG70iDUI/h0IBiCANhSATvSINQj+HQgGIIA2FUyIWGyIfICggDiApGyIkIAu/Ih0gJL0iDUI/h0IBiCANhSALIAtCP4dCAYiFUyIYGyIOIB+9IgtCP4dCAYggC4UgDr0iC0I/h0IBiCALhVMiIRsiHCAPIAwgChsiDyAZIBcgEhsiFyAPvSILQj+HQgGIIAuFIBe9IgtCP4dCAYggC4VTIgobIhkgESAmICobIgwgGb0iC0I/h0IBiCALhSAMvSILQj+HQgGIIAuFUyISGyIRIBy9IgtCP4dCAYggC4UgEb0iC0I/h0IBiCALhVMiIxs5AwggCSAOIB8gIRsiHyAMIBkgEhsiGSAfvSILQj+HQgGIIAuFIBm9IgtCP4dCAYggC4VTIhIbIgwgESAcICMbIg4gDL0iC0I/h0IBiCALhSAOvSILQj+HQgGIIAuFUyIhGzkDECAJIB0gJCAYGyIkIBQgIiAaGyIiICK9IgtCP4dCAYggC4UgJL0iC0I/h0IBiCALhVMiGBsiFCATIBsgFhsiEyAXIA8gChsiDyAPvSILQj+HQgGIIAuFIBO9IgtCP4dCAYggC4VTIgobIhcgF70iC0I/h0IBiCALhSAUvSILQj+HQgGIIAuFUyIWGyIbIBAgFSAeGyIVIBW9IgtCP4dCAYggC4UgG70iC0I/h0IBiCALhVMiGhs5A0ggCSAVIBsgGhs5A0AgCSAXIBQgFhsiFyAiICQgGBsiGyAPIBMgChsiDyAPvSILQj+HQgGIIAuFIBu9IgtCP4dCAYggC4VTIgobIhMgE70iC0I/h0IBiCALhSAXvSILQj+HQgGIIAuFUyIWGzkDOCAJIBkgHyASGyIZIA8gGyAKGyIPIA+9IgtCP4dCAYggC4UgGb0iC0I/h0IBiCALhVMiChsiGyATIBcgFhsiEyATvSILQj+HQgGIIAuFIBu9IgtCP4dCAYggC4VTIhIbOQMwIAkgEyAbIBIbOQMoIAkgDiAMICEbIhMgDyAZIAobIg8gD70iC0I/h0IBiCALhSATvSILQj+HQgGIIAuFUyIKGzkDICAJIA8gEyAKGzkDGEENIQoLIApBf2ogBk8NAgJAIAogBkYNACAJIAZBA3RqIRggCSAKQQN0IhZqIRIDQAJAIBIpAwAiJUI/h0IBiCAlhSINIBJBeGopAwAiC0I/h0IBiCALhVkNACAWIQYCQANAIAkgBmoiCiALNwMAAkAgBkEIRw0AIAkhBgwCCyAGQXhqIQYgDSAKQXBqKQMAIgtCP4dCAYggC4VTDQALIAkgBmohBgsgBiAlNwMACyAWQQhqIRYgEkEIaiISIBhHDQALCyAFDQEgCSAARiEKIAchBiAIIQkgCg0ACyAEQQN0IQcgCEF4aiEKIAAgAUEDdEF4aiIWaiEJQQAhEiAAIQYDQCADIBJqIAgpAwAiCyAGKQMAIg0gCyALQj+HQgGIhSIlIA0gDUI/h0IBiIUiK1MiGBs3AwAgAyAWaiAKKQMAIgsgCSkDACINIA0gDUI/h0IBiIUiDSALIAtCP4dCAYiFIgtTIgUbNwMAIApBeEEAIAUbaiEKIAlBeEEAIA0gC1kbaiEJIAYgJSArWUEDdGohBiAIIBhBA3RqIQggFkF4aiEWIAcgEkEIaiISRw0ACyAKQQhqIQoCQCABQQFxRQ0AIAMgEmogBiAIIAYgCkkiEhspAwA3AwAgCCAGIApPQQN0aiEIIAYgEkEDdGohBgsgBiAKRw0CIAggCUEIakcNAiABQQN0IgZFDQAgACADIAb8CgAACyADQYACaiSAgICAAA8LAAsQrYGAgAAAC6oRAR9/I4CAgIAAQYABayIDJICAgIAAAkACQAJAIAFBAkkNACABQSBLDQEgASABQQF2IgQgAUESSSIFGyEGIAEgBGshByAAIARBAnRqIQggACEJA0ACQAJAIAZBDEsNAEEBIQogBkEITQ0BIAkgCSgCICIKIAkoAhAiCyAKIAtLGyIMIAkoAgwiDSAJKAIAIg4gDSAOSxsiDyAMIA9LGyIQIAkoAhwiESAJKAIEIhIgESASSxsiEyANIA4gDSAOSRsiDSATIA1LGyIOIBAgDksbIhQgCSgCGCIVIAkoAhQiFiAJKAIIIhcgFiAXSxsiGCAVIBhLGyIZIAwgDyAMIA9JGyIMIBEgEiARIBJJGyIPIAwgD0sbIhEgGSARSxsiEiAUIBJLGzYCICAJIBUgGCAVIBhJGyIVIAogCyAKIAtJGyIKIBYgFyAWIBdJGyILIAogC0sbIhYgFSAWSRsiFyAMIA8gDCAPSRsiDCAXIAxJGyIPIAogCyAKIAtJGyIKIBMgDSATIA1JGyILIAogC0kbIg0gDyANSRs2AgAgCSAQIA4gECAOSRsiDiAVIBYgFSAWSxsiECAOIBBLGyITIBQgEiAUIBJJGyISIBMgEksbNgIcIAkgEyASIBMgEkkbIhIgDiAQIA4gEEkbIg4gGSARIBkgEUkbIhAgDiAQSxsiESAXIAwgFyAMSxsiDCAKIAsgCiALSxsiCiAMIApLGyILIBEgC0sbIhMgEiATSxs2AhggCSASIBMgEiATSRs2AhQgCSARIAsgESALSRsiCyAOIBAgDiAQSRsiDiAMIAogDCAKSRsiCiAOIApLGyIMIAsgDEsbNgIQIAkgCyAMIAsgDEkbNgIMIAkgDiAKIA4gCkkbIgogDyANIA8gDUsbIgsgCiALSxs2AgggCSAKIAsgCiALSRs2AgRBCSEKDAELIAkgCSgCMCIKIAkoAgAiCyAKIAtLGyIMIAkoAiwiDSAJKAIUIg4gDSAOSxsiDyAJKAIQIhAgDyAQSxsiESAMIBFLGyISIAkoAigiEyAJKAIEIhQgEyAUSxsiFSAJKAIgIhYgCSgCGCIXIBYgF0sbIhggFSAYSxsiGSAJKAIkIhogCSgCCCIbIBogG0sbIhwgCSgCHCIdIAkoAgwiHiAdIB5LGyIfIBwgH0sbIiAgGSAgSxsiISASICFLGzYCMCAJIAwgESAMIBFJGyIMIBUgGCAVIBhJGyIRIBwgHyAcIB9JGyIVIBEgFUsbIhggDCAYSxsiHCAWIBcgFiAXSRsiFiATIBQgEyAUSRsiEyAWIBNLGyIUIB0gHiAdIB5JGyIXIBogGyAaIBtJGyIaIBcgGksbIhsgFCAbSxsiHSAPIBAgDyAQSRsiDyAKIAsgCiALSRsiCiAPIApLGyILIB0gC0sbIhAgHCAQSxsiHiASICEgEiAhSRsiEiAZICAgGSAgSRsiGSANIA4gDSAOSRsiDSAZIA1LGyIOIBIgDksbIh8gHiAfSxs2AiwgCSAXIBogFyAaSRsiFyAWIBMgFiATSRsiEyAXIBNJGyIWIBkgDSAZIA1JGyINIA8gCiAPIApJGyIKIA0gCkkbIg8gFiAPSRs2AgAgCSAeIB8gHiAfSRsiGSASIA4gEiAOSRsiDiAcIBAgHCAQSRsiECAOIBBLGyISIBkgEksbNgIoIAkgESAVIBEgFUkbIhEgHSALIB0gC0kbIgsgESALSRsiFSANIAogDSAKSxsiCiAXIBMgFyATSxsiDSAKIA1JGyITIBUgE0kbIhcgDCAYIAwgGEkbIgwgFCAbIBQgG0kbIhQgDCAUSRsiGCAWIA8gFiAPSxsiDyAYIA9JGyIWIBcgFkkbNgIEIAkgGSASIBkgEkkbIhIgDCAUIAwgFEsbIgwgESALIBEgC0sbIgsgDCALSxsiESAOIBAgDiAQSRsiDiAKIA0gCiANSxsiCiAOIApLGyINIBEgDUsbIhAgEiAQSxs2AiQgCSASIBAgEiAQSRs2AiAgCSAMIAsgDCALSRsiCyAOIAogDiAKSRsiCiALIApLGyIMIBEgDSARIA1JGyINIAwgDUsbNgIcIAkgFSATIBUgE0sbIg4gGCAPIBggD0sbIg8gDiAPSRsiECAXIBYgFyAWSxsiESAQIBFJGzYCCCAJIAwgDSAMIA1JGyIMIAsgCiALIApJGyIKIA4gDyAOIA9LGyILIAogC0sbIg0gDCANSxs2AhggCSAMIA0gDCANSRs2AhQgCSAKIAsgCiALSRsiCiAQIBEgECARSxsiCyAKIAtLGzYCECAJIAogCyAKIAtJGzYCDEENIQoLIApBf2ogBk8NAgJAIAogBkYNACAJIAZBAnRqIQ8gCSAKQQJ0Ig5qIQ0DQAJAIA0oAgAiDCANQXxqKAIAIgpPDQAgDiEGAkADQCAJIAZqIgsgCjYCAAJAIAZBBEcNACAJIQYMAgsgBkF8aiEGIAwgC0F4aigCACIKSQ0ACyAJIAZqIQYLIAYgDDYCAAsgDkEEaiEOIA1BBGoiDSAPRw0ACwsgBQ0BIAkgAEYhCiAHIQYgCCEJIAoNAAsgBEECdCESIAhBfGohCSAAIAFBAnRBfGoiDmohDEEAIQ0gACELA0AgAyANaiAIKAIAIg8gCygCACIQIA8gEEkiERs2AgAgAyAOaiAMKAIAIgYgCSgCACIKIAYgCksbNgIAIA5BfGohDiAJQXxBACAGIApJG2ohCSAMQXxBACAGIApPG2ohDCALIA8gEE9BAnRqIQsgCCARQQJ0aiEIIBIgDUEEaiINRw0ACyAJQQRqIQYCQCABQQFxRQ0AIAMgDWogCyAIIAsgBkkiChsoAgA2AgAgCCALIAZPQQJ0aiEIIAsgCkECdGohCwsgCyAGRw0CIAggDEEEakcNAiABQQJ0IgZFDQAgACADIAb8CgAACyADQYABaiSAgICAAA8LAAsQrYGAgAAAC8kBAgN/A34CQCACQX9qIAFPDQACQCACIAFGDQAgACABQQN0aiEEIAAgAkEDdCIFaiEGA0ACQCAGKQMAIgdCP4dCAYggB4UiCCAGQXhqKQMAIglCP4dCAYggCYVZDQAgBSECAkADQCAAIAJqIgEgCTcDAAJAIAJBCEcNACAAIQIMAgsgAkF4aiECIAggAUFwaikDACIJQj+HQgGIIAmFUw0ACyAAIAJqIQILIAIgBzcDAAsgBUEIaiEFIAZBCGoiBiAERw0ACwsPCwALqgEBBX8CQCACQX9qIAFPDQACQCACIAFGDQAgACABQQJ0aiEEIAAgAkECdCIFaiEGA0ACQCAGKAIAIgcgBkF8aigCACIBTw0AIAUhAgJAA0AgACACaiIIIAE2AgACQCACQQRHDQAgACECDAILIAJBfGohAiAHIAhBeGooAgAiAUkNAAsgACACaiECCyACIAc2AgALIAVBBGohBSAGQQRqIgYgBEcNAAsLDwsAC7EBAgJ/An4jgICAgABBEGsiASSAgICAAAJAAkAgAEUNACAAKAIAIQIgAEIANwMAIAJBAXFFDQAgACkDECEDIAApAwghBAwBCyABEISBgIAAIAEpAwghAyABKQMAIQQLAkBBAC0A6KrAgABBAkcNAEH4nsCAAEH9AEG4n8CAABCbgYCAAAALQQBBAToA6KrAgABBACADNwPgqsCAAEEAIAQ3A9iqwIAAIAFBEGokgICAgAALzwICAn8CfiOAgICAAEEgayICJICAgIAAAkACQAJAIAFFDQAgASgCACEDIAFCADcDACADQQFxDQELQQAhAwJAQQAtAOiqwIAAQQFGDQBBABDEgICAAAtBAEEAKQPYqsCAACIEQgF8NwPYqsCAACACQQApA9ifwIAANwIMIAJBACkD4J/AgAA3AhRBACkD4KrAgAAhBQwBCyABKQMoIQUgASkDICEEIAEoAgghAyACIAEoAhw2AhggAiABKQIUNwMQIAIgASkCDDcDCAsCQAJAAkAgAC0AKEF/ag4CAQACC0H4nsCAAEH9AEG4n8CAABCbgYCAAAALIABBAjoAKCAAQQhqEN6AgIAACyAAIAM2AgAgACACKQMINwIEIAAgAikDEDcCDCAAIAIoAhg2AhQgAEEBOgAoIAAgBTcDICAAIAQ3AxggAkEgaiSAgICAACAAC+YCAQl/AkACQCABRQ0AIAEoAgAhAiABQQA2AgAgAkEBcUUNACABKAIcIQMgASgCGCEEIAEoAhQhBSABKAIQIQYgASgCDCEHIAEoAgghCCABKAIEIQkMAQtBBCEHQQghBEEAIQNBACEFQQAhBkEAIQhBACEJCwJAAkACQCAALQAcQX9qDgIAAgELIABBAjoAHAJAIAAoAgwiAkUNACAAKAIIIQEDQAJAIAEoAgAiCkUNACABQQRqKAIAIApBAnRBBBDigICAAAsgAUEMaiEBIAJBf2oiAg0ACwsCQCAAKAIEIgFFDQAgACgCCCABQQxsQQQQ4oCAgAALIAAoAhAiAUUNACAAKAIUIAFBA3RBCBDigICAAAsgAEEBOgAcIAAgAzYCGCAAIAQ2AhQgACAFNgIQIAAgBjYCDCAAIAc2AgggACAINgIEIAAgCTYCACAADwtB+J7AgABB/QBBuJ/AgAAQm4GAgAAAC9gDAwJ+Bn8BfAJAAkAgAUECSQ0AAkACQAJAIAApAwgiA0I/h0IBiCADhSAAKQMAIgRCP4dCAYggBIVTIgUNAEECIQYgAUECRg0BIABBEGohB0ECIQYDQCADQj+HQgGIIAOFIQQgBykDACIDQj+HQgGIIAOFIARTDQIgB0EIaiEHIAEgBkEBaiIGRw0ADAMLC0ECIQYgAUECRg0AIABBEGohB0ECIQYDQCADQj+HQgGIIAOFIQQgBykDACIDQj+HQgGIIAOFIARZDQEgB0EIaiEHIAEgBkEBaiIGRw0ADAILCyAGIAFHDQILIAVFDQAgACABQQN0aiEIQQAhBwJAIAFBAXYiBkEBRg0AIAZBAXEhCSAGQf7//z9xIQogCEF4aiEBQQAhByAAIQYDQCABKQMAIQMgASAGKwMAOQMAIAYgAzcDACAIIAdB/v///wFzQQN0aiICKQMAIQMgAiAGQQhqIgUrAwA5AwAgBSADNwMAIAFBcGohASAGQRBqIQYgCiAHQQJqIgdHDQALIAlFDQELIAAgB0EDdGoiBisDACELIAYgCCAHQX9zQQN0aiIBKQMANwMAIAEgCzkDAAsPCyAAIAFBACABQQFyZ0EBdEE+cyACELOAgIAAC50DAQd/AkACQCABQQJJDQACQAJAAkAgACgCBCIDIAAoAgBJIgQNAEECIQUgAUECRg0BIABBCGohBkECIQUDQCAGKAIAIgcgA0kNAiAGQQRqIQYgByEDIAEgBUEBaiIFRw0ADAMLC0ECIQUgAUECRg0AIABBCGohBkECIQUDQCAGKAIAIgcgA08NASAGQQRqIQYgByEDIAEgBUEBaiIFRw0ADAILCyAFIAFHDQILIARFDQAgACABQQJ0aiEEQQAhBgJAIAFBAXYiBUEBRg0AIAVBAXEhCCAFQf7///8AcSEJIARBfGohA0EAIQYgACEFA0AgAygCACEBIAMgBSgCADYCACAFIAE2AgAgBCAGQf7///8Dc0ECdGoiASgCACEHIAEgBUEEaiICKAIANgIAIAIgBzYCACADQXhqIQMgBUEIaiEFIAkgBkECaiIGRw0ACyAIRQ0BCyAAIAZBAnRqIgUoAgAhAyAFIAQgBkF/c0ECdGoiBigCADYCACAGIAM2AgALDwsgACABQQAgAUEBcmdBAXRBPnMgAhC0gICAAAu5AQICfwN+AkAgA0H4////AXFFDQAgACAAIANBA3YiA0EFdCIFaiAAIANBOGwiBmogAyAEEMmAgIAAIQAgASABIAVqIAEgBmogAyAEEMmAgIAAIQEgAiACIAVqIAIgBmogAyAEEMmAgIAAIQILIAAgAiABIAApAwAiB0I/h0IBiCAHhSIHIAEpAwAiCEI/h0IBiCAIhSIIUyIDIAggAikDACIJQj+HQgGIIAmFIglTcxsgAyAHIAlTcxsLlgEBAn8CQCADQfj///8BcUUNACAAIAAgA0EDdiIDQQR0IgVqIAAgA0EcbCIGaiADIAQQyoCAgAAhACABIAEgBWogASAGaiADIAQQyoCAgAAhASACIAIgBWogAiAGaiADIAQQyoCAgAAhAgsgACACIAEgACgCACIDIAEoAgAiBEkiBSAEIAIoAgAiBklzGyAFIAMgBklzGwu1AgQCfwF+A38BfgJAIAFBAXYgAWoiA0UNAANAAkACQCADQX9qIgMgAUkNACADIAFrIQQMAQsgACkDACEFIAAgACADQQN0aiIGKQMANwMAIAYgBTcDAEEAIQQLAkAgBEEBdCIHQQFyIgYgASADIAEgA0kbIghPDQADQAJAAkAgB0ECaiIHIAhJDQAgBiEGDAELIAYgACAGQQN0aikDACIFQj+HQgGIIAWFIAAgB0EDdGopAwAiBUI/h0IBiCAFhVNqIQYLIAAgBEEDdGoiBCkDACIFQj+HQgGIIAWFIAAgBkEDdGoiBykDACIJQj+HQgGIIAmFWQ0BIAcgBT4CACAEIAk+AgAgBCAJQiCIPgIEIAcgBUIgiD4CBCAGIQQgBkEBdCIHQQFyIgYgCEkNAAsLIAMNAAsLC/MBAQd/AkAgAUEBdiABaiIDRQ0AA0ACQAJAIANBf2oiAyABSQ0AIAMgAWshBAwBCyAAKAIAIQUgACAAIANBAnRqIgQoAgA2AgAgBCAFNgIAQQAhBAsCQCAEQQF0IgZBAXIiBSABIAMgASADSRsiB08NAANAAkACQCAGQQJqIgYgB0kNACAFIQUMAQsgBSAAIAVBAnRqKAIAIAAgBkECdGooAgBJaiEFCyAAIARBAnRqIgQoAgAiBiAAIAVBAnRqIggoAgAiCU8NASAIIAY2AgAgBCAJNgIAIAUhBCAFQQF0IgZBAXIiBSAHSQ0ACwsgAw0ACwsL6QMCAX8GfiOAgICAAEHQAGsiAiSAgICAACACQgA3AzggAkIANwNAIAIgACkDCCIDNwMwIAIgACkDACIENwMoIAIgA0LzytHLp4zZsvQAhTcDICACIANC7d6R85bM3LfkAIU3AxggAiAEQuHklfPW7Nm87ACFNwMQIAIgBEL1ys2D16zbt/MAhTcDCCABKAIEIQAgAiABKAIIIgE2AkwgAkEIaiACQcwAakEEEM6AgIAAIAJBCGogACABQQJ0EM6AgIAAIAIpAwghBCACKQMYIQMgAjUCQCEFIAIpAzghBiACKQMgIQcgAikDECEIIAJB0ABqJICAgIAAIAcgBiAFQjiGhCIFhSIGQhCJIAYgCHwiBoUiB0IViSAHIAMgBHwiBEIgiXwiB4UiCEIQiSAIIAYgA0INiSAEhSIDfCIEQiCJQv8BhXwiBoUiCEIViSAIIAcgBYUgBCADQhGJhSIDfCIEQiCJfCIFhSIHQhCJIAcgBCADQg2JhSIDIAZ8IgRCIIl8IgaFIgdCFYkgByAEIANCEYmFIgMgBXwiBEIgiXwiBYUiB0IQiSAHIANCDYkgBIUiAyAGfCIEQiCJfCIGhUIViSADQhGJIASFIgNCDYkgAyAFfIUiA0IRiYUgAyAGfCIDQiCJhSADhQvrBAIEfwZ+IAAgACgCOCACajYCOAJAAkAgACgCPCIDDQBBACEEDAELQQQhBQJAAkBBCCADayIEIAIgBCACSRsiBkEETw0AQgAhB0EAIQUMAQsgATUAACEHCwJAIAVBAXIgBk8NACABIAVqMwAAIAVBA3SthiAHhCEHIAVBAnIhBQsCQCAFIAZPDQAgASAFajEAACAFQQN0rYYgB4QhBwsgACAAKQMwIAcgA0EDdK2GhCIHNwMwAkAgAiAESQ0AIAAgACkDCCAAKQMYIAeFIgh8IgkgACkDECIKQg2JIAogACkDAHwiCoUiC3wiDCALQhGJhTcDECAAIAxCIIk3AwggACAJIAhCEImFIghCFYkgCCAKQiCJfCIIhTcDGCAAIAggB4U3AwAMAQsgACADIAJqNgI8DwsgAiAEayICQQdxIQUCQCAEIAJBeHEiAk8NACAAKQMIIQggACkDECEHIAApAxghCSAAKQMAIQoDQCABIARqKQAAIgsgCYUiCSAIfCIIIAogB3wiCiAHQg2JhSIHfCIMIAdCEYmFIQcgCCAJQhCJhSIIQhWJIAggCkIgiXwiCoUhCSAMQiCJIQggCiALhSEKIARBCGoiBCACSQ0ACyAAIAc3AxAgACAJNwMYIAAgCDcDCCAAIAo3AwALQQQhAgJAAkAgBUEETw0AQgAhB0EAIQIMAQsgASAEajUAACEHCwJAIAJBAXIgBU8NACABIARqIAJqMwAAIAJBA3SthiAHhCEHIAJBAnIhAgsCQCACIAVPDQAgASACIARqajEAACACQQN0rYYgB4QhBwsgACAHNwMwIAAgBTYCPAvdAwIBfwZ+I4CAgIAAQdAAayIDJICAgIAAIANCADcDOCADQgA3A0AgAyAAKQMIIgQ3AzAgAyAAKQMAIgU3AyggAyAEQvPK0cunjNmy9ACFNwMgIAMgBELt3pHzlszct+QAhTcDGCADIAVC4eSV89bs2bzsAIU3AxAgAyAFQvXKzYPXrNu38wCFNwMIIAMgAjYCTCADQQhqIANBzABqQQQQzoCAgAAgA0EIaiABIAJBAnQQzoCAgAAgAykDCCEFIAMpAxghBCADNQJAIQYgAykDOCEHIAMpAyAhCCADKQMQIQkgA0HQAGokgICAgAAgCCAHIAZCOIaEIgaFIgdCEIkgByAJfCIHhSIIQhWJIAggBCAFfCIFQiCJfCIIhSIJQhCJIAkgByAEQg2JIAWFIgR8IgVCIIlC/wGFfCIHhSIJQhWJIAkgCCAGhSAFIARCEYmFIgR8IgVCIIl8IgaFIghCEIkgCCAFIARCDYmFIgQgB3wiBUIgiXwiB4UiCEIViSAIIAUgBEIRiYUiBCAGfCIFQiCJfCIGhSIIQhCJIAggBEINiSAFhSIEIAd8IgVCIIl8IgeFQhWJIARCEYkgBYUiBEINiSAEIAZ8hSIEQhGJhSAEIAd8IgRCIImFIASFC7QEBwF/AX4EfwJ+A38BfgJ/IABBEGoiAyABEM2AgIAAIQQCQCAAKAIIDQAgAEEBIAMQ2YCAgAAaCyABKAIIIgVBAnQhBiAAKAIEIgcgBKdxIQggBEIZiCIJQv8Ag0KBgoSIkKDAgAF+IQogASgCBCELIAAoAgAhA0EAIQxBACENA38CQAJAAkACQCADIAhqKQAAIg4gCoUiBEJ/hSAEQv/9+/fv37//fnyDQoCBgoSIkKDAgH+DIgRQDQADQAJAIAUgAyAEeqdBA3YgCGogB3FBBHRrIg9BeGooAgBHDQAgCyAPQXRqKAIAIAYQroGAgABFDQMLIARCf3wgBIMiBFBFDQALCyAOQoCBgoSIkKDAgH+DIQQCQCAMQQFGDQAgBFANAiAEeqdBA3YgCGogB3EhEAsCQCAEIA5CAYaDQgBSDQBBASEMDAMLAkAgAyAQaiwAACIIQQBIDQAgAyADKQMAQoCBgoSIkKDAgH+DeqdBA3YiEGotAAAhCAsgAyAQaiAJp0H/AHEiDzoAACADIBBBeGogB3FqQQhqIA86AAAgACAAKAIIIAhBAXFrNgIIIAAgACgCDEEBajYCDCADIBBBBHRrIgBBfGogAjYCACAAQXBqIgAgASgCCDYCCCAAIAEpAgA3AgBBAA8LIA9BfGoiACgCACEDIAAgAjYCAAJAIAEoAgAiAEUNACALIABBAnRBBBDigICAAAsgAw8LQQAhDAsgDUEIaiINIAhqIAdxIQgMAAsLCABB8KnAgAALKAACQEEALQDMqsCAAEEBRg0AQbCqwIAAIAAQxoCAgAAaC0GwqsCAAAvIAgMDfwF+AX8jgICAgABBEGsiACSAgICAAAJAAkACQEEAKALwqcCAACIBQf////8HTw0AQQAgAUEBajYC8KnAgAAgAEEEakEAKAL4qcCAAEEAKAL8qcCAAEEAEJyAgIAAQQBBACgC8KnAgABBf2o2AvCpwIAAIAAoAgQiAUF+Rg0BAkACQCABQX9HDQBBACEBDAELQQAhAkEAKALgqcCAAA0DIAApAgghA0EAQX82AuCpwIAAAkBBACgC5KnAgAAiBEUNAEEAKALoqcCAACAEQQN0QQgQ4oCAgABBACgC4KnAgABBAWohAgtBACADNwLoqcCAAEEAIAE2AuSpwIAAQQAgAjYC4KnAgAAgA6chAQsgAEEQaiSAgICAACABDwtB6J7AgAAQqIGAgAAAC0HInsCAABCCgYCAAAALQdiewIAAEKaBgIAAAAvIAgMDfwF+AX8jgICAgABBEGsiACSAgICAAAJAAkACQEEAKALwqcCAACIBQf////8HTw0AQQAgAUEBajYC8KnAgAAgAEEEakEAKAL4qcCAAEEAKAL8qcCAAEEBEJyAgIAAQQBBACgC8KnAgABBf2o2AvCpwIAAIAAoAgQiAUF+Rg0BAkACQCABQX9HDQBBACEBDAELQQAhAkEAKALgqcCAAA0DIAApAgghA0EAQX82AuCpwIAAAkBBACgC5KnAgAAiBEUNAEEAKALoqcCAACAEQQN0QQgQ4oCAgABBACgC4KnAgABBAWohAgtBACADNwLoqcCAAEEAIAE2AuSpwIAAQQAgAjYC4KnAgAAgA6chAQsgAEEQaiSAgICAACABDwtB6J7AgAAQqIGAgAAAC0HInsCAABCCgYCAAAALQdiewIAAEKaBgIAAAAs8AQF/I4CAgIAAQRBrIgEkgICAgAAgASAANgIMQcifwIAAIAFBDGoQvYCAgAAhACABQRBqJICAgIAAIAALDgBByJ/AgAAQvICAgAALRwACQEEALQDMqsCAAEEBRg0AQbCqwIAAQQAQxoCAgAAaCwJAQQAoArCqwIAARQ0AQdiewIAAEKaBgIAAAAtBACgCxKrAgAALDgBB6J/AgAAQv4CAgAAL+gwGCX8BfgN/AX4BfwF+I4CAgIAAQSBrIgMkgICAgAACQAJAAkACQAJAIAAoAgwiBCABaiIBIARJDQACQCABIAAoAgQiBSAFQQFqIgZBA3YiB0EHbCAFQQhJGyIIQQF2TQ0AIAhBAWoiCSABIAkgAUsbIgFBD0kNAgJAIAFB/////wFLDQBBfyABQQN0QQduQX9qZ3YiAUH+////AEsNBSABQQFqIQEMBAsgA0EYakEBEJOBgIAAIAMoAhghAQwFCwJAIAZFDQAgACgCACEJQQAhAQJAAkAgByAGQQdxQQBHaiIHQQFGDQAgB0EBcSEKIAdB/v///wNxIQtBACEBA0AgCSABaiIHIAcpAwAiDEJ/hUIHiEKBgoSIkKDAgAGDIAxC//79+/fv37//AIR8NwMAIAdBCGoiByAHKQMAIgxCf4VCB4hCgYKEiJCgwIABgyAMQv/+/fv379+//wCEfDcDACABQRBqIQEgC0F+aiILDQALIApFDQELIAkgAWoiASABKQMAIgxCf4VCB4hCgYKEiJCgwIABgyAMQv/+/fv379+//wCEfDcDAAsCQAJAIAZBCEkNACAJIAZqIAkpAAA3AAAMAQsgBkUNACAJQQhqIAkgBvwKAAALQQAhBwNAAkAgCSAHIgFqIgstAABBgAFHDQAgCSABQQR0a0FwaiENIAkgAUF/c0EEdGohDgJAA0AgBSACIA0QzYCAgACnIgpxIgchBgJAIAkgB2opAABCgIGChIiQoMCAf4MiDEIAUg0AQQghDyAHIQYDQCAGIA9qIQYgD0EIaiEPIAkgBiAFcSIGaikAAEKAgYKEiJCgwIB/gyIMUA0ACwsCQCAJIAx6p0EDdiAGaiAFcSIGaiwAAEEASA0AIAkpAwBCgIGChIiQoMCAf4N6p0EDdiEGCwJAIAYgB2sgASAHa3MgBXFBCEkNACAJIAZqIgctAAAhDyAHIApBGXYiCjoAACAJIAZBeGogBXFqQQhqIAo6AAAgCSAGQQR0a0FwaiEHIA9B/wFGDQIgDigAACEGIA4gBygAADYAACAHIAY2AAAgBygABCEGIAcgDigABDYABCAOIAY2AAQgDigACCEGIA4gBygACDYACCAHIAY2AAggBygADCEGIAcgDigADDYADCAOIAY2AAwMAQsLIAsgCkEZdiIHOgAAIAkgAUF4aiAFcWpBCGogBzoAAAwBCyALQf8BOgAAIAkgAUF4aiAFcWpBCGpB/wE6AAAgByAOKQAINwAIIAcgDikAADcAAAsgAUEBaiEHIAEgBUcNAAsLIAAgCCAEazYCCEF/IQEMBAsgA0EBEJOBgIAAIAMoAgAhAQwDC0EEIAFBCHFBCGogAUEESRshAQsgAUEIaiIJIAFBBHQiC2oiByAJSQ0AIAdB+P///wdLDQAQ5YCAgAACQCAHQQgQ4YCAgAAiBg0AIANBEGpBAUEIIAcQlIGAgAAgAygCECEBDAILIAYgC2ohBwJAIAlFDQAgB0H/ASAJ/AsACyABQX9qIgYgAUEDdkEHbCABQQlJGyEPAkACQCAEDQAgACgCACEIDAELIAAoAgAiCCkDAEJ/hUKAgYKEiJCgwIB/gyEMQQAhASAEIQ0gCCEJA0ACQCAMQgBSDQADQCABQQhqIQEgCUEIaiIJKQMAQoCBgoSIkKDAgH+DIgxCgIGChIiQoMCAf1ENAAsgDEKAgYKEiJCgwIB/hSEMCwJAIAcgBiACIAggDHqnQQN2IAFqQQR0a0FwaiIKEM2AgIAApyIOcSILaikAAEKAgYKEiJCgwIB/gyIQQgBSDQBBCCERA0AgCyARaiELIBFBCGohESAHIAsgBnEiC2opAABCgIGChIiQoMCAf4MiEFANAAsLIAxCf3whEgJAIAcgEHqnQQN2IAtqIAZxIgtqLAAAQQBIDQAgBykDAEKAgYKEiJCgwIB/g3qnQQN2IQsLIBIgDIMhDCAHIAtqIA5BGXYiDjoAACAHIAtBeGogBnFqQQhqIA46AAAgByALQQR0a0FwaiILIAopAAg3AAggCyAKKQAANwAAIA1Bf2oiDQ0ACwsgACAGNgIEIAAgBzYCACAAIA8gBGs2AghBfyEBIAVFDQEgBSAFQQR0QRdqQXBxIglqQQlqIgVFDQEgCCAJayAFQQgQ4oCAgAAMAQsgA0EIakEBEJOBgIAAIAMoAgghAQsgA0EgaiSAgICAACABC8sCBAN/AX4CfwF+AkAgACgCDCIBRQ0AIAAoAgAiAkEIaiEDIAIpAwBCf4VCgIGChIiQoMCAf4MhBANAAkAgBEIAUg0AA0AgAyIFQQhqIQMgAkGAf2ohAiAFKQMAQoCBgoSIkKDAgH+DIgRCgIGChIiQoMCAf1ENAAsgBEKAgYKEiJCgwIB/hSEECwJAIAIgBHqnQQF0QfABcWsiBUFwaigCACIGRQ0AIAVBdGooAgAgBkECdEEEEOKAgIAACyAEQn98IQcgBUF8aiIGKAIAIgUgBSgCAEF/aiIFNgIAAkAgBQ0AIAYQuoCAgAALIAcgBIMhBCABQX9qIgENAAtBACEDAkAgACgCBCICRQ0AAkAgAkEJaiIDRQ0AIAAoAgBB/wEgA/wLAAsgAiACQQFqQQN2QQdsIAJBCEkbIQMLIAAgAzYCCCAAQQA2AgwLC4YtCAh/AXwCfwF8Bn8MfAN/A3wjgICAgABB8AJrIgMkgICAgABBACEEIANBDGpBAEHkAvwLAAJAAkACQAJAAkACQAJAAkACQAJAQQAgAkF/aiIFIAJBAkkiBhsiBw0AQQghCEEAIQkMAQsQ5YCAgAAgB0EDdCIHQQgQ4YCAgAAiCEUNASAFIQkLAkAgBg0AIAVBA3EhCiABKwMAIQtBACEMAkACQCACQX5qQQNPDQAgASEGDAELIAVBfHEhDUEAIQxBACEGA0AgCCAGaiIHIAEgBmoiBEEIaisDACIOIAuhOQMAIAdBCGogBEEQaisDACILIA6hOQMAIAdBEGogBEEYaisDACIOIAuhOQMAIAdBGGogBEEgaisDACILIA6hOQMAIAZBIGohBiANIAxBBGoiDEcNAAsgBSEEIApFDQEgASAGaiEGCyAGQQhqIQYgCCAMQQN0aiEHA0AgByAGKwMAIg4gC6E5AwAgBkEIaiEGIAdBCGohByAOIQsgCkF/aiIKDQALIAUhBAsgBUEDdCEGQQAhByAFQf////8BSw0BIAZB+P///wdLDQECQAJAIAUNAEEIIQwMAQsQ5YCAgABBCCEHIAZBCBDhgICAACIMRQ0CQQAhBkEAIQcDQCAEIAdGDQQgDCAGaiAIIAZqKwMAmTkDACAGQQhqIQYgBSAHQQFqIgdHDQALC0EAIQdBACAEQX9qIg8gBEECSRsiEEEDdCEGIBBB/////wFLDQMgBkH4////B0sNA0EAIRECQAJAIAYNAEEIIRJBACEQDAELEOWAgIAAQQghByAGQQgQ4YCAgAAiEkUNBAsCQCAEQQJJDQAgD0EDcSEKIAgrAwAhCwJAAkACQCAEQX5qQQNPDQBBACENIAghBgwBCyAPQXxxIRNBACENQQAhBgNAIBIgBmoiB0QAAAAAAADwP0QAAAAAAAAAACALIAggBmoiBEEIaisDACIOokQAAAAAAAAAAGMbOQMAIAdBCGpEAAAAAAAA8D9EAAAAAAAAAAAgDiAEQRBqKwMAIguiRAAAAAAAAAAAYxs5AwAgB0EQakQAAAAAAADwP0QAAAAAAAAAACALIARBGGorAwAiDqJEAAAAAAAAAABjGzkDACAHQRhqRAAAAAAAAPA/RAAAAAAAAAAAIA4gBEEgaisDACILokQAAAAAAAAAAGMbOQMAIAZBIGohBiATIA1BBGoiDUcNAAsgCkUNASAIIAZqIQYLIAZBCGohBiASIA1BA3RqIQcDQCAHRAAAAAAAAPA/RAAAAAAAAAAAIAsgBisDACIOokQAAAAAAAAAAGMbOQMAIAZBCGohBiAHQQhqIQcgDiELIApBf2oiCg0ACwsgDyERCxDlgICAAEGQAUEIEOGAgIAAIhRFDQREAAAAAAAAAIAhFQJAAkAgAg0AQQAhCkQAAAAAAADwPyEWRAAAAAAAAAAAIRdEAAAAAAAAAAAhGEQAAAAAAAAAACEZRAAAAAAAAACAIRpEAAAAAAAAAIAhG0QAAAAAAAAAACEcRAAAAAAAAAAAIR1EAAAAAAAAAAAhHgwBCyACQQNxIQcCQAJAAkAgBUEDTw0ARAAAAAAAAACAIQ5BACEEDAELIAJB/P///wBxIQpEAAAAAAAAAIAhDkEAIQQgASEGA0AgDiAGKwMAoCAGQQhqKwMAoCAGQRBqKwMAoCAGQRhqKwMAoCEOIAZBIGohBiAKIARBBGoiBEcNAAsgB0UNAQsgASAEQQN0aiEGA0AgDiAGKwMAoCEOIAZBCGohBiAHQX9qIgcNAAsLIAJBA3EhBwJAAkACQCAFQQNPDQBEAAAAAAAAAIAhC0EAIQQMAQsgAkH8////AHEhCkQAAAAAAAAAgCELQQAhBCABIQYDQCALIAYrAwCgIAZBCGorAwCgIAZBEGorAwCgIAZBGGorAwCgIQsgBkEgaiEGIAogBEEEaiIERw0ACyAHRQ0BCyABIARBA3RqIQYDQCALIAYrAwCgIQsgBkEIaiEGIAdBf2oiBw0ACwsgAkEDcSEHIAsgArgiFqMhCwJAAkACQCAFQQNPDQBEAAAAAAAAAIAhH0EAIQQMAQsgAkH8////AHEhCkQAAAAAAAAAgCEfQQAhBCABIQYDQCAfIAYrAwAgC6EiICAgoqAgBkEIaisDACALoSIfIB+ioCAGQRBqKwMAIAuhIh8gH6KgIAZBGGorAwAgC6EiHyAfoqAhHyAGQSBqIQYgCiAEQQRqIgRHDQALIAdFDQELIAEgBEEDdGohBgNAIB8gBisDACALoSIgICCioCEfIAZBCGohBiAHQX9qIgcNAAsLIAJBA3EhDUEAIQdBACEEAkACQCAFQQNJDQAgAkH8////AHEhCkEAIQcgASEGQQAhBANAIAcgBisDAEQAAAAAAAA2QGVqIAZBCGorAwBEAAAAAAAANkBlaiAGQRBqKwMARAAAAAAAADZAZWogBkEYaisDAEQAAAAAAAA2QGVqIQcgBkEgaiEGIAogBEEEaiIERw0ACyANRQ0BCyABIARBA3RqIQYgDSEEA0AgByAGKwMARAAAAAAAADZAZWohByAGQQhqIQYgBEF/aiIEDQALC0EAIQRBACEKAkACQCAFQQNJDQAgAkEDcSEPIAJB/P///wBxIRNBACEEIAEhBkEAIQoDQCAEIAYrAwBEAAAAAADgdEBmaiAGQQhqKwMARAAAAAAA4HRAZmogBkEQaisDAEQAAAAAAOB0QGZqIAZBGGorAwBEAAAAAADgdEBmaiEEIAZBIGohBiATIApBBGoiCkcNAAsgD0UNAQsgASAKQQN0aiEGIA0hCgNAIAQgBisDAEQAAAAAAOB0QGZqIQQgBkEIaiEGIApBf2oiCg0ACwtBACEKQQAhEwJAAkAgBUEDSQ0AIAJBA3EhISACQfz///8AcSEPQQAhCiABIQZBACETA0AgCiAGKwMARAAAAAAAAFlAY2ogBkEIaisDAEQAAAAAAABZQGNqIAZBEGorAwBEAAAAAAAAWUBjaiAGQRhqKwMARAAAAAAAAFlAY2ohCiAGQSBqIQYgDyATQQRqIhNHDQALICFFDQELIAEgE0EDdGohBgNAIAogBisDAEQAAAAAAABZQGNqIQogBkEIaiEGIA1Bf2oiDQ0ACwsCQAJAAkAgBQ0AQQAhDUEAIRMMAQsgAkEBcSEhIAJB/v///wBxIQ9BACENIAEhBkEAIRMDQCANIAYrAwAiCyALRAAAAAAAAOA/op0iCyALoKFEAAAAAAAA8D9haiAGQQhqKwMAIgsgC0QAAAAAAADgP6KdIgsgC6ChRAAAAAAAAPA/YWohDSAGQRBqIQYgDyATQQJqIhNHDQALICFFDQELIA0gASATQQN0aisDACILIAtEAAAAAAAA4D+inSILIAugoUQAAAAAAADwP2FqIQ0LAkACQAJAIAUNAEEAIRNBACEPDAELIAJBAXEhIiACQf7///8AcSEhQQAhEyABIQZBACEPA0AgBkEIaisDAEQAAAAAAAAkQBC5gYCAACELIBMgBisDAEQAAAAAAAAkQBC5gYCAAEQAAAAAAAAAAGFqIAtEAAAAAAAAAABhaiETIAZBEGohBiAhIA9BAmoiD0cNAAsgIkUNAQsgEyABIA9BA3RqKwMARAAAAAAAACRAELmBgIAARAAAAAAAAAAAYWohEwsCQAJAAkAgBQ0AQQAhD0EAISEMAQsgAkEBcSEjIAJB/v///wBxISJBACEPIAEhBkEAISEDQCAGQQhqKwMARAAAAAAAACRAELmBgIAAIQsgDyAGKwMARAAAAAAAACRAELmBgIAARAAAAAAAABRAYWogC0QAAAAAAAAUQGFqIQ8gBkEQaiEGICIgIUECaiIhRw0ACyAjRQ0BCyAPIAEgIUEDdGorAwBEAAAAAAAAJEAQuYGAgABEAAAAAAAAFEBhaiEPCyAOIBajIRsgD7ggFqMhFyATuCAWoyEeIA24IBajIRggCrggFqMhHSAEuCAWoyEZIAe4IBajIRwgHyAWo58hGkEAIQogAiEGA0AgASsDAPwDIgdB5AJPDQcgA0EMaiAHaiIHLQAAIQQgB0EBOgAAIAFBCGohASAKIARqIQogBkF/aiIGDQALC0QAAAAAAAAAgCEkAkAgBUUNACAFQQNxIQcCQAJAAkAgAkF+aiINQQNPDQBEAAAAAAAAAIAhDkEAIQQMAQsgBUH8////AXEhAUQAAAAAAAAAgCEOQQAhBCAMIQYDQCAOIAYrAwCgIAZBCGorAwCgIAZBEGorAwCgIAZBGGorAwCgIQ4gBkEgaiEGIAEgBEEEaiIERw0ACyAHRQ0BCyAMIARBA3RqIQYDQCAOIAYrAwCgIQ4gBkEIaiEGIAdBf2oiBw0ACwsgBUEDcSEHAkACQAJAIA1BA08NAEQAAAAAAAAAgCELQQAhBAwBCyAFQfz///8BcSEBRAAAAAAAAACAIQtBACEEIAwhBgNAIAsgBisDAKAgBkEIaisDAKAgBkEQaisDAKAgBkEYaisDAKAhCyAGQSBqIQYgASAEQQRqIgRHDQALIAdFDQELIAwgBEEDdGohBgNAIAsgBisDAKAhCyAGQQhqIQYgB0F/aiIHDQALCyAFQQNxIQcgCyAFuCIkoyELAkACQAJAIA1BA08NAEQAAAAAAAAAgCEfQQAhBAwBCyAFQfz///8BcSEBRAAAAAAAAACAIR9BACEEIAwhBgNAIB8gBisDACALoSIgICCioCAGQQhqKwMAIAuhIh8gH6KgIAZBEGorAwAgC6EiHyAfoqAgBkEYaisDACALoSIfIB+ioCEfIAZBIGohBiABIARBBGoiBEcNAAsgB0UNAQsgDCAEQQN0aiEGA0AgHyAGKwMAIAuhIiAgIKKgIR8gBkEIaiEGIAdBf2oiBw0ACwsgDiAkoyEVIB8gJKOfISQLAkACQCAFDQBBACEERAAAAAAAAPA/ISBEAAAAAAAAAAAhJUQAAAAAAAAAACEmDAELIAUgAkF+aiITTQ0HIAVBA3EhAUEAIQdBACEEAkACQCATQQNJDQAgBUH8////AXEhDUEAIQcgDCEGQQAhBANAIAcgBisDAEQAAAAAAAA0QGVqIAZBCGorAwBEAAAAAAAANEBlaiAGQRBqKwMARAAAAAAAADRAZWogBkEYaisDAEQAAAAAAAA0QGVqIQcgBkEgaiEGIA0gBEEEaiIERw0ACyABRQ0BCyAMIARBA3RqIQYgASEEA0AgByAGKwMARAAAAAAAADRAZWohByAGQQhqIQYgBEF/aiIEDQALCyAFuCEgIAe4IQtBACEHQQAhBAJAAkAgE0EDSQ0AIAVBA3EhDyAFQfz///8BcSENQQAhByAMIQZBACEEA0AgByAGKwMARAAAAAAAAGlAZmogBkEIaisDAEQAAAAAAABpQGZqIAZBEGorAwBEAAAAAAAAaUBmaiAGQRhqKwMARAAAAAAAAGlAZmohByAGQSBqIQYgDSAEQQRqIgRHDQALIA9FDQELIAwgBEEDdGohBiABIQQDQCAHIAYrAwBEAAAAAAAAaUBmaiEHIAZBCGohBiAEQX9qIgQNAAsLIAsgIKMhJiAHuCAgoyElQQAhBEEAIQcCQCATQQNJDQAgBUEDcSETIAVB/P///wFxIQ1BACEEIAwhBkEAIQcDQCAEIAYrAwBEAAAAAACAcUBmaiAGQQhqKwMARAAAAAAAgHFAZmogBkEQaisDAEQAAAAAAIBxQGZqIAZBGGorAwBEAAAAAACAcUBmaiEEIAZBIGohBiANIAdBBGoiB0cNAAsgE0UNAQsgDCAHQQN0aiEGA0AgBCAGKwMARAAAAAAAgHFAZmohBCAGQQhqIQYgAUF/aiIBDQALCwJAAkAgEQ0ARAAAAAAAAACAIQsMAQsgEUEDcSEHAkACQCARQQRPDQBEAAAAAAAAAIAhC0EAIQEMAQsgEUF8cSENRAAAAAAAAACAIQtBACEBIBIhBgNAIAsgBisDAKAgBkEIaisDAKAgBkEQaisDAKAgBkEYaisDAKAhCyAGQSBqIQYgDSABQQRqIgFHDQALIAdFDQELIBIgAUEDdGohBgNAIAsgBisDAKAhCyAGQQhqIQYgB0F/aiIHDQALC0EAIQ1BACEHAkACQAJAAkACQCARQX9qIiFFDQAgESARQX5qIgYgESARQQBHayIHIAYgB0kbIgFNDQIgByAGTQ0BICFBA3EhASASKwMAIQ5BACEHAkACQCAGQQNPDQBBACETDAELIBJBIGohBiAhQXxxIQ9BACEHQQAhEwNAIAcgDiAGQWhqKwMAIh+iRAAAAAAAAAAAZGogHyAGQXBqKwMAIg6iRAAAAAAAAAAAZGogDiAGQXhqKwMAIh+iRAAAAAAAAAAAZGogHyAGKwMAIg6iRAAAAAAAAAAAZGohByAGQSBqIQYgDyATQQRqIhNHDQALIAFFDQELIBNBA3QgEmpBCGohBgNAIAcgDiAGKwMAIh+iRAAAAAAAAAAAZGohByAGQQhqIQYgHyEOIAFBf2oiAQ0ACwsgBQ0CRAAAAAAAAAAAIR8MAwsgAUEBaiARQZCKwIAAEJ2BgIAAAAsgESARQYCKwIAAEJ2BgIAAAAsgBSACQX5qIg9NDQgCQAJAAkAgDw0AQQAhAUEAIQ0MAQsgBUEBcSECIAVB/v///wFxIRNBACEBIAwhBkEAIQ0DQCAGQQhqKwMARAAAAAAAACRAELmBgIAAIQ4gASAGKwMARAAAAAAAACRAELmBgIAARAAAAAAAAAAAYWogDkQAAAAAAAAAAGFqIQEgBkEQaiEGIBMgDUECaiINRw0ACyACRQ0BCyABIAwgDUEDdGorAwBEAAAAAAAAJEAQuYGAgABEAAAAAAAAAABhaiEBCyABuCEfAkACQCAPDQBBACENQQAhAQwBCyAFQQFxIQ8gBUH+////AXEhE0EAIQ0gDCEGQQAhAQNAIA0gBisDACIOIA5EAAAAAAAA4D+inSIOIA6goUQAAAAAAAAAAGFqIAZBCGorAwAiDiAORAAAAAAAAOA/op0iDiAOoKFEAAAAAAAAAABhaiENIAZBEGohBiATIAFBAmoiAUcNAAsgD0UNAQsgDSAMIAFBA3RqKwMAIg4gDkQAAAAAAADgP6KdIg4gDqChRAAAAAAAAAAAYWohDQsgFCAHuCAhQQEgIUEBSxu4ozkDeCAUIAsgEUEBIBFBAUsbuKM5A3AgFCAEuCAgozkDaCAUICU5A2AgFCAmOQNYIBQgJDkDUCAUIBU5A0ggFCAKuCAWozkDQCAUIBc5AzggFCAeOQMwIBQgGDkDKCAUIB05AyAgFCAZOQMYIBQgHDkDECAUIBo5AwggFCAbOQMAIABBEjYCCCAAIBQ2AgQgAEESNgIAIBQgHyAgozkDgAEgFCANuCAgozkDiAECQCAQRQ0AIBIgEEEDdEEIEOKAgIAACwJAIAVFDQAgDCAFQQN0QQgQ4oCAgAALAkAgCUUNACAIIAlBA3RBCBDigICAAAsgA0HwAmokgICAgAAPC0EIIAcQlYGAgAAACyAHIAYQlYGAgAAACyAEIARBoJLAgAAQnYGAgAAACyAHIAYQlYGAgAAAC0EIQZABEJaBgIAAAAsgB0HkAkHgicCAABCdgYCAAAALIAUgBUHwicCAABCdgYCAAAALIAUgBUGgisCAABCdgYCAAAALowgEEn8DfAN/AnwjgICAgABBgC1rIgUkgICAgAAgBUEANgIIIAVCgICAgIABNwIAIAVB5wc2AiQgBULggICAgBQ3AhwgBUKQgICAgAY3AhQgBUHoIWohBiAFQcgWakEIaiEHIAVBDGpBCGohCEEIIQlBACEKQQAhCwJAAkACQAJAAkACQANAIAggC0ECdGooAgAhDCAFQShqQQBBkAv8CwAgBUG4C2pBAEGQC/wLAAJAIAwgAiAMIAJJGyINRQ0AIA1BAnQhDiABIQ8DQCAPKAIAIhBB5AJPDQMgBUEoaiAQQQJ0aiIQIBAoAgBBAWo2AgAgD0EEaiEPIA5BfGoiDg0ACwsCQCAMIAQgDCAESRsiEUUNACARQQJ0IQ4gAyEPA0AgDygCACIQQeQCTw0EIAVBuAtqIBBBAnRqIhAgECgCAEEBajYCACAPQQRqIQ8gDkF8aiIODQALCyARIA0gBCANSRshEiALQQFqIQsgByAFQShqQZAL/AoAACAGIAVBuAtqQZAL/AoAACAFQgA3AvgsIAVCgICAgMAsNwLgIUEAIQxBCCEQQQAhE0EAIRRBACEVA0AgEyAFQcgWaiAQaiIOKAIAIg9BAEogDkGYC2ooAgAiDkEASnFqIRMgDiAPIA4gD0gbIBRqIRQgDiAPbCAVaiEVIAwgDiAPakEASmohDCAQQQRqIhBBmAtHDQALAkACQCASDQBBACEWRAAAAAAAAPA/IRdEAAAAAAAAAAAhGEQAAAAAAAAAACEZDAELQQAhGiADIQ4gASEQQQAhDwNAIA0gD0YNBSARIA9GDQYgGiAQKAIAIA4oAgBGaiEaIA5BBGohDiAQQQRqIRAgEiAPQQFqIg9HDQALIBq4IBK4IhijIRlBACEWIA0hDyARIQ4gAyEQIAEhGgNAIA9FDQcgDkUNCCAWIBooAgAiGyAQKAIAIhxrIBwgG2sgGyAcSxtBFUlqIRYgD0F/aiEPIA5Bf2ohDiAQQQRqIRAgGkEEaiEaIBJBf2oiEg0ACyAYIRcLIBO4IAy4oyEdIBS3IBijIRggFrggF6MhFyAVtyANIBFsuKMhHgJAIAUoAgAgCmtBBEsNACAFIApBBUEIQQgQtYCAgAAgBSgCBCEJIAUoAgghCgsgCSAKQQN0aiIPIB05AyAgDyAYOQMYIA8gHjkDECAPIBc5AwggDyAZOQMAIAUgCkEFaiIKNgIIIAtBBUcNAAsgACAFKAIINgIIIAAgBSkCADcCACAFQYAtaiSAgICAAA8LIBBB5AJB7J/AgAAQnYGAgAAACyAQQeQCQfyfwIAAEJ2BgIAAAAsgDSANQbCKwIAAEJ2BgIAAAAsgESARQcCKwIAAEJ2BgIAAAAsgDSANQdCKwIAAEJ2BgIAAAAsgESARQeCKwIAAEJ2BgIAAAAuBRw4EfwF8AX8BfAJ/AXwEfwF8BX8GfAh/AnwDfgJ8I4CAgIAAQdACayIDJICAgIAAIAMgASACENuAgIAAIAJBA3QhBAJAAkACQCACRQ0AEOWAgIAAIARBCBDhgICAACIFDQFBCCAEEJWBgIAAAAtBACEGQQghBQwBCwJAIARFDQAgBSABIAT8CgAAC0EBIQYgAyADQc8CajYCQCACQQFGDQACQAJAIAJBFUkNACAFIAIgA0HAAGoQx4CAgAAMAQsgBSACQQEgA0HAAGoQwoCAgAALIAIhBgsgA0Kuj4XXx8Lr9z83A5gBIANCs+bMmbPmzPc/NwOQASADQubMmbPmzJn3PzcDiAEgA0LNmbPmzJmz9j83A4ABIANCgICAgICAgPQ/NwN4IANCgICAgICAgPA/NwNwIANCgICAgICAgOg/NwNoIANCmrPmzJmz5tw/NwNgIANCmrPmzJmz5tQ/NwNYIANCmrPmzJmz5sw/NwNQIANC+6i4vZTcnsI/NwNIIANBCzYCRCACQX9quCEHQQghCAJAAkACQANAIANBwABqIAhqKwMAIAeiIgmc/AMiCiACTw0CIAmb/AMiCyACTw0BIAUgCkEDdGorAwAiDCAJIAmdoSAFIAtBA3RqKwMAIAyhoqAhCQJAIAMoAggiCiADKAIARw0AIAMQuYCAgAALIAMoAgQgCkEDdGogCTkDACADIApBAWoiDTYCCCAIQQhqIghB4ABHDQALIAJBA3EhC0EAIQpBACEOAkACQCACQX9qIg9BA0kNACACQfz///8AcSEQQQAhCiABIQhBACEOA0AgCiAIKwMARAAAAAAAABRAZWogCEEIaisDAEQAAAAAAAAUQGVqIAhBEGorAwBEAAAAAAAAFEBlaiAIQRhqKwMARAAAAAAAABRAZWohCiAIQSBqIQggECAOQQRqIg5HDQALIAtFDQELIAEgDkEDdGohCCALIQ4DQCAKIAgrAwBEAAAAAAAAFEBlaiEKIAhBCGohCCAOQX9qIg4NAAsLIAK4IREgCrghCUEAIQpBACEOAkACQCAPQQNJDQAgAkEDcSESIAJB/P///wBxIRBBACEKIAEhCEEAIQ4DQCAKIAgrAwBEAAAAAADgdUBkaiAIQQhqKwMARAAAAAAA4HVAZGogCEEQaisDAEQAAAAAAOB1QGRqIAhBGGorAwBEAAAAAADgdUBkaiEKIAhBIGohCCAQIA5BBGoiDkcNAAsgEkUNAQsgASAOQQN0aiEIA0AgCiAIKwMARAAAAAAA4HVAZGohCiAIQQhqIQggC0F/aiILDQALCyAJIBGjIQkgCrggEaMhDAJAIAMoAgAgDWtBAUsNACADIA1BAkEIQQgQtYCAgAAgAygCCCENCyADKAIEIA1BA3RqIgggDDkDCCAIIAk5AwAgAyANQQJqIhA2AgggAkEDcSELQQAhCkEAIQ4CQAJAIA9BA0kNACACQfz///8AcSENQQAhCiABIQhBACEOA0AgCiAIKwMARAAAAAAAACRAZWogCEEIaisDAEQAAAAAAAAkQGVqIAhBEGorAwBEAAAAAAAAJEBlaiAIQRhqKwMARAAAAAAAACRAZWohCiAIQSBqIQggDSAOQQRqIg5HDQALIAtFDQELIAEgDkEDdGohCCALIQ4DQCAKIAgrAwBEAAAAAAAAJEBlaiEKIAhBCGohCCAOQX9qIg4NAAsLIAq4IQlBACEKQQAhDgJAAkAgD0EDSQ0AIAJBA3EhEiACQfz///8AcSENQQAhCiABIQhBACEOA0AgCiAIKwMARAAAAAAAkHVAZGogCEEIaisDAEQAAAAAAJB1QGRqIAhBEGorAwBEAAAAAACQdUBkaiAIQRhqKwMARAAAAAAAkHVAZGohCiAIQSBqIQggDSAOQQRqIg5HDQALIBJFDQELIAEgDkEDdGohCANAIAogCCsDAEQAAAAAAJB1QGRqIQogCEEIaiEIIAtBf2oiCw0ACwsgCSARoyEJIAq4IBGjIQwCQCADKAIAIBBrQQFLDQAgAyAQQQJBCEEIELWAgIAAIAMoAgghEAsgAygCBCAQQQN0aiIIIAw5AwggCCAJOQMAIAMgEEECaiIQNgIIIAJBA3EhC0EAIQpBACEOAkACQCAPQQNJDQAgAkH8////AHEhDUEAIQogASEIQQAhDgNAIAogCCsDAEQAAAAAAAA0QGVqIAhBCGorAwBEAAAAAAAANEBlaiAIQRBqKwMARAAAAAAAADRAZWogCEEYaisDAEQAAAAAAAA0QGVqIQogCEEgaiEIIA0gDkEEaiIORw0ACyALRQ0BCyABIA5BA3RqIQggCyEOA0AgCiAIKwMARAAAAAAAADRAZWohCiAIQQhqIQggDkF/aiIODQALCyAKuCEJQQAhCkEAIQ4CQAJAIA9BA0kNACACQQNxIRIgAkH8////AHEhDUEAIQogASEIQQAhDgNAIAogCCsDAEQAAAAAAPB0QGRqIAhBCGorAwBEAAAAAADwdEBkaiAIQRBqKwMARAAAAAAA8HRAZGogCEEYaisDAEQAAAAAAPB0QGRqIQogCEEgaiEIIA0gDkEEaiIORw0ACyASRQ0BCyABIA5BA3RqIQgDQCAKIAgrAwBEAAAAAADwdEBkaiEKIAhBCGohCCALQX9qIgsNAAsLIAkgEaMhCSAKuCARoyEMAkAgAygCACAQa0EBSw0AIAMgEEECQQhBCBC1gICAACADKAIIIRALIAMoAgQgEEEDdGoiCCAMOQMIIAggCTkDACADIBBBAmoiEDYCCCACQQNxIQtBACEKQQAhDgJAAkAgD0EDSQ0AIAJB/P///wBxIQ1BACEKIAEhCEEAIQ4DQCAKIAgrAwBEAAAAAAAAREBlaiAIQQhqKwMARAAAAAAAAERAZWogCEEQaisDAEQAAAAAAABEQGVqIAhBGGorAwBEAAAAAAAAREBlaiEKIAhBIGohCCANIA5BBGoiDkcNAAsgC0UNAQsgASAOQQN0aiEIIAshDgNAIAogCCsDAEQAAAAAAABEQGVqIQogCEEIaiEIIA5Bf2oiDg0ACwsgCrghCUEAIQpBACEOAkACQCAPQQNJDQAgAkEDcSESIAJB/P///wBxIQ1BACEKIAEhCEEAIQ4DQCAKIAgrAwBEAAAAAACwc0BkaiAIQQhqKwMARAAAAAAAsHNAZGogCEEQaisDAEQAAAAAALBzQGRqIAhBGGorAwBEAAAAAACwc0BkaiEKIAhBIGohCCANIA5BBGoiDkcNAAsgEkUNAQsgASAOQQN0aiEIA0AgCiAIKwMARAAAAAAAsHNAZGohCiAIQQhqIQggC0F/aiILDQALCyAJIBGjIQkgCrggEaMhDAJAIAMoAgAgEGtBAUsNACADIBBBAkEIQQgQtYCAgAAgAygCCCEQCyADKAIEIBBBA3RqIgggDDkDCCAIIAk5AwAgAyAQQQJqIhA2AgggAkEDcSELQQAhCkEAIQ4CQAJAIA9BA0kNACACQfz///8AcSENQQAhCiABIQhBACEOA0AgCiAIKwMARAAAAAAAAFRAZWogCEEIaisDAEQAAAAAAABUQGVqIAhBEGorAwBEAAAAAAAAVEBlaiAIQRhqKwMARAAAAAAAAFRAZWohCiAIQSBqIQggDSAOQQRqIg5HDQALIAtFDQELIAEgDkEDdGohCCALIQ4DQCAKIAgrAwBEAAAAAAAAVEBlaiEKIAhBCGohCCAOQX9qIg4NAAsLIAq4IQlBACEKQQAhDgJAAkAgD0EDSQ0AIAJBA3EhEiACQfz///8AcSENQQAhCiABIQhBACEOA0AgCiAIKwMARAAAAAAAMHFAZGogCEEIaisDAEQAAAAAADBxQGRqIAhBEGorAwBEAAAAAAAwcUBkaiAIQRhqKwMARAAAAAAAMHFAZGohCiAIQSBqIQggDSAOQQRqIg5HDQALIBJFDQELIAEgDkEDdGohCANAIAogCCsDAEQAAAAAADBxQGRqIQogCEEIaiEIIAtBf2oiCw0ACwsgCSARoyEJIAq4IBGjIQwCQCADKAIAIBBrQQFLDQAgAyAQQQJBCEEIELWAgIAAIAMoAgghEAsgAygCBCAQQQN0aiIIIAw5AwggCCAJOQMAIAMgEEECajYCCCACQQNxIQoCQAJAAkAgD0EDTw0ARAAAAAAAAACAIQlBACELDAELIAJB/P///wBxIQ5EAAAAAAAAAIAhCUEAIQsgASEIA0AgCSAIKwMAoCAIQQhqKwMAoCAIQRBqKwMAoCAIQRhqKwMAoCEJIAhBIGohCCAOIAtBBGoiC0cNAAsgCkUNAQsgASALQQN0aiEIA0AgCSAIKwMAoCEJIAhBCGohCCAKQX9qIgoNAAsLIAJBA3EhCiAJIBGjIQkCQAJAAkAgD0EDTw0ARAAAAAAAAACAIQxBACELDAELIAJB/P///wBxIQ5EAAAAAAAAAIAhDEEAIQsgASEIA0AgDCAIKwMAIAmhIgcgB6KgIAhBCGorAwAgCaEiDCAMoqAgCEEQaisDACAJoSIMIAyioCAIQRhqKwMAIAmhIgwgDKKgIQwgCEEgaiEIIA4gC0EEaiILRw0ACyAKRQ0BCyABIAtBA3RqIQgDQCAMIAgrAwAgCaEiByAHoqAhDCAIQQhqIQggCkF/aiIKDQALCxDlgICAAAJAIARBCBDhgICAACILRQ0AIAwgEaOfIQwgAkEDdCEKQQAhCAJAA0AgCiAIRg0BIAsgCGogASAIaisDAEQAAAAAAEBmwKCZOQMAIAogCEEIaiIIRw0ACyACIA8gAiAPSRsiEEEBaiIPQQNxIQoCQAJAAkAgEEEDTw0ARAAAAAAAAACAIQlBACEODAELIA9B/P///wFxIQ1EAAAAAAAAAIAhCUEAIQ4gCyEIA0AgCSAIKwMAoCAIQQhqKwMAoCAIQRBqKwMAoCAIQRhqKwMAoCEJIAhBIGohCCANIA5BBGoiDkcNAAsgCkUNAQsgCyAOQQN0aiEIA0AgCSAIKwMAoCEJIAhBCGohCCAKQX9qIgoNAAsLEOWAgIAAAkAgBEEIEOGAgIAAIg5FDQAgCSARoyEHIAJBA3QhCkEAIQgCQANAIAogCEYNASAOIAhqIAEgCGorAwBEAAAAAABAZsCgIgkgCaIiCSAJojkDACAKIAhBCGoiCEcNAAsgD0EDcSEKAkACQAJAIBBBA08NAEQAAAAAAAAAgCEJQQAhDQwBCyAPQfz///8BcSEQRAAAAAAAAACAIQlBACENIA4hCANAIAkgCCsDAKAgCEEIaisDAKAgCEEQaisDAKAgCEEYaisDAKAhCSAIQSBqIQggECANQQRqIg1HDQALIApFDQELIA4gDUEDdGohCANAIAkgCCsDAKAhCSAIQQhqIQggCkF/aiIKDQALCyAJIBGjIQkCQCADKAIAIAMoAggiCGtBAksNACADIAhBA0EIQQgQtYCAgAAgAygCCCEICyADKAIEIAhBA3RqIgogCTkDECAKIAc5AwggCiAMOQMAIAMgCEEDajYCCCAOIARBCBDigICAACALIARBCBDigICAACADQSA2AiQgA0KIgICAgAI3AhwgA0KCgICAwAA3AhQgA0HAAGpBCGohEyADQQxqQQhqIRRBACEVA0AgFCAVQQJ0aigCACEQIANBADYCMCADQoCAgICAATcCKCADQQA2AjwgA0KAgICAgAE3AjQgA0HAAGpBAEGIAvwLAAJAAkACQCAQQQFqIhZFDQBBACESRAAAAAAAAAAAIRcgFiACTQ0BQQghD0QAAAAAAAAAgCEYRAAAAAAAAAAAIRlEAAAAAAAAAAAhGkQAAAAAAAAAACEbQQAhDUQAAAAAAAAAgCEcDAILQcygwIAAQRxB6KDAgAAQqoGAgAAACyAQQQJqIR0gFkEDcSEPIBZBfHEhCyAQQXxxIQ4gEEEDcSEeIBBBA3QhHyADQcAAaiAWQQN0IiBqISEgFrghGEQAAAAAAAAAACEbIBBBIUkhIiAWQRRLISNEAAAAAAAAAAAhGkQAAAAAAAAAACEZIAEhDSACISQCQANAAkACQCAQDQBEAAAAAAAASUAhCQwBCyANIB9qKwMAIQdEAAAAAAAASUAhCUEAIQoCQCAQQQRJDQAgDSEIA0AgCEEYaisDACAHoZkiDCAIQRBqKwMAIAehmSIRIAhBCGorAwAgB6GZIiUgCCsDACAHoZkiJiAJIAkgCWIbIgkgCSAmICYgJmIbIiYgCSAmYxsiCSAJIAliGyIJIAkgJSAlICViGyIlIAkgJWMbIgkgCSAJYhsiCSAJIBEgESARYhsiESAJIBFjGyIJIAkgCWIbIgkgCSAMIAwgDGIbIgwgCSAMYxshCSAIQSBqIQggDiAKQQRqIgpHDQALIB5FDQELIA0gCkEDdGohCCAeIQoDQCAIKwMAIAehmSIMIAkgCSAJYhsiCSAJIAwgDCAMYhsiDCAJIAxjGyEJIAhBCGohCCAKQX9qIgoNAAsLAkAgAygCMCIIIAMoAihHDQAgA0EoahC5gICAAAsgAygCLCAIQQN0aiAJOQMAIAMgCEEBajYCMEQAAAAAAAAAgCEJQQAhCgJAAkAgEEEDSSIEDQAgDSEIA0AgCSAIKwMAoCAIQQhqKwMAoCAIQRBqKwMAoCAIQRhqKwMAoCEJIAhBIGohCCALIApBBGoiCkcNAAsgD0UNAQsgDSAKQQN0aiEIIA8hCgNAIAkgCCsDAKAhCSAIQQhqIQggCkF/aiIKDQALCyAJIBijIQkCQCADKAI8IgggAygCNEcNACADQTRqELmAgIAACyADKAI4IAhBA3RqIAk5AwAgAyAIQQFqNgI8RAAAAAAAAACAIQlBACEKAkACQCAEDQAgDSEIA0AgCSAIKwMAoCAIQQhqKwMAoCAIQRBqKwMAoCAIQRhqKwMAoCEJIAhBIGohCCALIApBBGoiCkcNAAsgD0UNAQsgDSAKQQN0aiEIIA8hCgNAIAkgCCsDAKAhCSAIQQhqIQggCkF/aiIKDQALCyAJIBijIQlEAAAAAAAAAIAhDEEAIQoCQAJAIAQNACANIQgDQCAMIAgrAwAgCaEiByAHoqAgCEEIaisDACAJoSIMIAyioCAIQRBqKwMAIAmhIgwgDKKgIAhBGGorAwAgCaEiDCAMoqAhDCAIQSBqIQggCyAKQQRqIgpHDQALIA9FDQELIA0gCkEDdGohCCAPIQoDQCAMIAgrAwAgCaEiByAHoqAhDCAIQQhqIQggCkF/aiIKDQALCwJAICJFDQAgDCAYoyEJAkAgIEUNACADQcAAaiANICD8CgAACyAJnyEHIAMgA0HPAmo2AsgCAkACQCAQRQ0AAkACQCAjDQBBACEEIBMhCgNAAkAgCikDACInQj+HQgGIICeFIiggCkF4aikDACIpQj+HQgGIICmFWQ0AIAQhCAJAA0AgA0HAAGogCGpBCGogKTcDAAJAIAgNACADQcAAaiEIDAILICggCEF4aiIIIANBwABqaikDACIpQj+HQgGIICmFUw0ACyADQcAAaiAIakEIaiEICyAIICc3AwALIARBCGohBCAKQQhqIgogIUcNAAwCCwsgA0HAAGogFiADQcgCahDHgICAAAtEAAAAAAAwdkAhCUQAAAAAAAAAACEMIAMrA0AhESAdIQogEyEIA0AgCCsDACIlIBGhIhEgDCAMIAxiGyIMIAwgESARIBFiIgQbIiYgDCAmZBshDCARIAkgCSAJYhsiCSAJIBEgBBsiESAJIBFjGyEJIAhBCGohCCAlIREgCkF/aiIKQQNPDQAMAgsLRAAAAAAAAAAAIQxEAAAAAAAwdkAhCQsgDUEIaiENIBsgB6AhGyAaIAygIRogGSAJoCEZIBYgJEF/aiIkSw0CDAELC0EAIBBBIUH4oMCAABCcgYCAAAALIAMoAiwhDwJAIAMoAjAiDQ0AQQAhDUQAAAAAAAAAgCEYRAAAAAAAAACAIRwMAQsgDUEDcSEKAkACQAJAIA1BBEkiBEUNAEQAAAAAAAAAgCEMQQAhCwwBCyANQXxxIQ5EAAAAAAAAAIAhDEEAIQsgDyEIA0AgDCAIKwMAoCAIQQhqKwMAoCAIQRBqKwMAoCAIQRhqKwMAoCEMIAhBIGohCCAOIAtBBGoiC0cNAAsgCkUNAQsgDyALQQN0aiEIIAohCwNAIAwgCCsDAKAhDCAIQQhqIQggC0F/aiILDQALCyANQQNxISQgDbghJQJAAkACQCAERQ0ARAAAAAAAAACAIQlBACELDAELIA1BfHEhDkQAAAAAAAAAgCEJQQAhCyAPIQgDQCAJIAgrAwCgIAhBCGorAwCgIAhBEGorAwCgIAhBGGorAwCgIQkgCEEgaiEIIA4gC0EEaiILRw0ACyAkRQ0BCyAPIAtBA3RqIQggCiELA0AgCSAIKwMAoCEJIAhBCGohCCALQX9qIgsNAAsLIAkgJaMhCQJAAkACQCAERQ0ARAAAAAAAAACAIQdBACELDAELIA1BfHEhDkQAAAAAAAAAgCEHQQAhCyAPIQgDQCAHIAgrAwAgCaEiESARoqAgCEEIaisDACAJoSIHIAeioCAIQRBqKwMAIAmhIgcgB6KgIAhBGGorAwAgCaEiByAHoqAhByAIQSBqIQggDiALQQRqIgtHDQALICRFDQELIA8gC0EDdGohCANAIAcgCCsDACAJoSIRIBGioCEHIAhBCGohCCAKQX9qIgoNAAsLIAwgJaMhGCAHICWjnyEcCyACIBBrIgS4IRFEAAAAAAAA8D8hJUQAAAAAAAAAACEmAkACQCACIBBGDQAgDSAEQX9qTQ0BIARBA3EhDkEAIQtBACEKAkACQCAEQQRJIiQNACAEQXxxIQ1BACELIA8hCEEAIQoDQCALIAgrAwBEAAAAAAAAAEBlaiAIQQhqKwMARAAAAAAAAABAZWogCEEQaisDAEQAAAAAAAAAQGVqIAhBGGorAwBEAAAAAAAAAEBlaiELIAhBIGohCCANIApBBGoiCkcNAAsgDkUNAQsgDyAKQQN0aiEIIA4hCgNAIAsgCCsDAEQAAAAAAAAAQGVqIQsgCEEIaiEIIApBf2oiCg0ACwsgBEEDcSEgQQAhCkEAIQ0CQAJAICQNACAEQXxxIRBBACEKIA8hCEEAIQ0DQCAKIAgrAwBEAAAAAAAAJEBlaiAIQQhqKwMARAAAAAAAACRAZWogCEEQaisDAEQAAAAAAAAkQGVqIAhBGGorAwBEAAAAAAAAJEBlaiEKIAhBIGohCCAQIA1BBGoiDUcNAAsgIEUNAQsgDyANQQN0aiEIIA4hDQNAIAogCCsDAEQAAAAAAAAkQGVqIQogCEEIaiEIIA1Bf2oiDQ0ACwsgC7ghCUEAIRJBACELAkACQCAkDQAgBEF8cSENQQAhEiAPIQhBACELA0AgEiAIKwMARAAAAAAAADRAZWogCEEIaisDAEQAAAAAAAA0QGVqIAhBEGorAwBEAAAAAAAANEBlaiAIQRhqKwMARAAAAAAAADRAZWohEiAIQSBqIQggDSALQQRqIgtHDQALICBFDQELIA8gC0EDdGohCANAIBIgCCsDAEQAAAAAAAA0QGVqIRIgCEEIaiEIIA5Bf2oiDg0ACwsgCSARoyEmIAq4IBGjIRcgESElCyASuCEqAkACQCADKAI8Ig0NAEQAAAAAAAAAgCEJDAELIAMoAjghECANQQNxIQoCQAJAAkAgDUEESSIPRQ0ARAAAAAAAAACAIQlBACELDAELIA1BfHEhDkQAAAAAAAAAgCEJQQAhCyAQIQgDQCAJIAgrAwCgIAhBCGorAwCgIAhBEGorAwCgIAhBGGorAwCgIQkgCEEgaiEIIA4gC0EEaiILRw0ACyAKRQ0BCyAQIAtBA3RqIQggCiELA0AgCSAIKwMAoCEJIAhBCGohCCALQX9qIgsNAAsLIAkgDbgiK6MhCQJAAkACQCAPRQ0ARAAAAAAAAACAIQxBACELDAELIA1BA3EhDyANQXxxIQ5EAAAAAAAAAIAhDEEAIQsgECEIA0AgDCAIKwMAIAmhIgcgB6KgIAhBCGorAwAgCaEiDCAMoqAgCEEQaisDACAJoSIMIAyioCAIQRhqKwMAIAmhIgwgDKKgIQwgCEEgaiEIIA4gC0EEaiILRw0ACyAPRQ0BCyAQIAtBA3RqIQgDQCAMIAgrAwAgCaEiByAHoqAhDCAIQQhqIQggCkF/aiIKDQALCyAMICujnyEJCyAbIBGjIQwgGiARoyEHIBkgEaMhESAqICWjISUCQCADKAIAIAMoAggiCmtBCEsNACADIApBCUEIQQgQtYCAgAAgAygCCCEKCyADKAIEIApBA3RqIgggCTkDQCAIIAw5AzggCCAHOQMwIAggETkDKCAIICU5AyAgCCAXOQMYIAggJjkDECAIIBw5AwggCCAYOQMAIAMgCkEJajYCCAJAIAMoAjQiCEUNACADKAI4IAhBA3RBCBDigICAAAsCQCADKAIoIghFDQAgAygCLCAIQQN0QQgQ4oCAgAALIBVBAWoiFUEFRg0IDAELCyANIA1B8IrAgAAQnYGAgAAACyACIAJBwJLAgAAQnYGAgAAAC0EIIAQQlYGAgAAACyACIAJBsJLAgAAQnYGAgAAAC0EIIAQQlYGAgAAACyALIAJBmKHAgAAQnYGAgAAACyAKIAJBiKHAgAAQnYGAgAAACwJAAkAgAkGiAUsNACACQQJ2IgpBA2wgAkEDcSIIaiEWIAogCEEAR2ohICAKQQF0IAhBAiAIQQJJG2ohJAwBCyACQUBqIRZB4AAhJEEgISALAkACQAJAAkAgICACSw0AIAIgFkkNASAkICBJDQIgJCACSw0CIBYgJEkNAyADQQxqIAEgIBDbgICAACADKAIQIRAgAygCFCEIIANBwABqIAEgFkEDdGogAiAWaxDbgICAACADKAJAIR4gAygCRCEPAkACQAJAIAMoAkgiCiAIIAogCEkbIgggAygCACADKAIIIiJrTQ0AIAMgIiAIQQhBCBC1gICAACADKAIIISIMAQsgCEUNAQtBACEKIAMoAgQhHwJAIAhBAUYNACAIQQFxIQIgCEEDdEFwcSEEIB8gIkEDdGohEkEAIQpBACEIA0AgEiAIaiILIBAgCGoiDisDACAPIAhqIg0rAwChOQMAIAtBCGogDkEIaisDACANQQhqKwMAoTkDACAKQX5qIQogBCAIQRBqIghHDQALICIgCmshIiACRQ0BQQAgCmshCgsgHyAiQQN0aiAQIApBA3QiCGorAwAgDyAIaisDAKE5AwAgIkEBaiEiCyAkQQN0IQggIEEDdCEKIAMgIjYCCAJAIB5FDQAgDyAeQQN0QQgQ4oCAgAALIBYgJGshCyAkICBrIQ4gASAIaiENIAEgCmohCAJAIAMoAgwiCkUNACAQIApBA3RBCBDigICAAAsgA0EMaiAIIA4Q24CAgAAgAygCECEQIAMoAhQhCCADQcAAaiANIAsQ24CAgAAgAygCQCEgIAMoAkQhDwJAAkACQCADKAJIIgogCCAKIAhJGyIIIAMoAgAgAygCCCIka00NACADICQgCEEIQQgQtYCAgAAgAygCCCEkDAELIAhFDQELQQAhCiADKAIEIRYCQCAIQQFGDQAgCEEBcSEiIAhBA3RBcHEhBCAWICRBA3RqIRJBACEKQQAhCANAIBIgCGoiCyAQIAhqIg4rAwAgDyAIaiINKwMAoTkDACALQQhqIA5BCGorAwAgDUEIaisDAKE5AwAgCkF+aiEKIAQgCEEQaiIIRw0ACyAkIAprISQgIkUNAUEAIAprIQoLIBYgJEEDdGogECAKQQN0IghqKwMAIA8gCGorAwChOQMAICRBAWohJAsgAyAkNgIIAkAgIEUNACAPICBBA3RBCBDigICAAAsCQCADKAIMIghFDQAgECAIQQN0QQgQ4oCAgAALIAAgAygCCDYCCCAAIAMpAgA3AgAgBSAGQQN0QQgQ4oCAgAAgA0HQAmokgICAgAAPC0EAICAgAkG8oMCAABCcgYCAAAALIBYgAiACQaygwIAAEJyBgIAAAAsgICAkIAJBnKDAgAAQnIGAgAAACyAkIBYgAkGMoMCAABCcgYCAAAALsQIEBH8BfgJ/AX4CQCAAKAIEIgFFDQACQCAAKAIMIgJFDQAgACgCACIDQQhqIQQgAykDAEJ/hUKAgYKEiJCgwIB/gyEFA0ACQCAFQgBSDQADQCAEIgZBCGohBCADQYB/aiEDIAYpAwBCgIGChIiQoMCAf4MiBUKAgYKEiJCgwIB/UQ0ACyAFQoCBgoSIkKDAgH+FIQULAkAgAyAFeqdBAXRB8AFxayIGQXBqKAIAIgdFDQAgBkF0aigCACAHQQJ0QQQQ4oCAgAALIAVCf3whCCAGQXxqIgcoAgAiBiAGKAIAQX9qIgY2AgACQCAGDQAgBxC6gICAAAsgCCAFgyEFIAJBf2oiAg0ACwsgAUEEdCIDIAFqQRlqIgRFDQAgACgCACADa0FwaiAEQQgQ4oCAgAALC4kIAgd/AXwjgICAgABB0ABrIgQkgICAgAAgBCACNgIEEOWAgIAAAkAgAiACbCIFQQN0IgZBCBDhgICAACIHRQ0AIAVBf2oiCEEHcSEJIAchCgJAAkAgBUF+akEHSQ0AIAhBeHEhCCAHIQoDQCAKQoCAgICAgIDwPzcDACAKQThqQoCAgICAgIDwPzcDACAKQTBqQoCAgICAgIDwPzcDACAKQShqQoCAgICAgIDwPzcDACAKQSBqQoCAgICAgIDwPzcDACAKQRhqQoCAgICAgIDwPzcDACAKQRBqQoCAgICAgIDwPzcDACAKQQhqQoCAgICAgIDwPzcDACAKQcAAaiEKIAhBeGoiCA0ACyAJRQ0BCwNAIApCgICAgICAgPA/NwMAIApBCGohCiAJQX9qIgkNAAsLIApCgICAgICAgPA/NwMAIAQgBzYCDCAEIAU2AgggBCAFNgIQAkACQCABQQJJDQAgAUEBaiEIIABBBGohCiAAKAIAIQkDQCAJIAJsIAooAgAiCWoiACAFTw0CIAcgAEEDdGoiACAAKwMARAAAAAAAAPA/oDkDACAKQQRqIQogCEF/aiIIQQNPDQALCyAFuEQAAAAAAADgP6IgAUF/arigIQsgByEKAkAgBkF4aiIIQRhxQRhGDQBBACAIQQN2QQFqQQNxayEJIAchCgNAIAogCisDACALozkDACAKQQhqIQogCUEBaiIJDQALCwJAIAhBGEkNACAHIAZqIQgDQCAKIAorAwAgC6M5AwAgCkEIaiIJIAkrAwAgC6M5AwAgCkEQaiIJIAkrAwAgC6M5AwAgCkEYaiIJIAkrAwAgC6M5AwAgCkEgaiIKIAhHDQALCyAEIAI2AjQgBCAFNgIwIAQgBzYCLCAEQRRqIARBLGoQkICAgAAgBCACNgI4IARBADYCNCAEIARBCGo2AjAgBCAEQQRqNgIsIARBIGogBEEsahCMgICAACAEQQA2AjQgBCAEKAIMIgo2AiwgBCAKIAQoAhAiCUEDdGo2AjAgA0EIaiEIIAMoAgghCiADKAIAIQAgBCAEQSBqNgJAIAQgBEEEajYCPCAEIARBFGo2AjgCQCAJIAAgCmtNDQAgAyAKIAlBCEEIELWAgIAAIAMoAgghCgsgAygCBCEJIAQgCjYCSCAEIAg2AkQgBCAJNgJMIARBLGogBEHEAGoQnoCAgAACQCAEKAIgIgpFDQAgBCgCJCAKQQN0QQgQ4oCAgAALAkAgBCgCFCIKRQ0AIAQoAhggCkEDdEEIEOKAgIAACwJAIAQoAggiCkUNACAEKAIMIApBA3RBCBDigICAAAsgBEHQAGokgICAgAAPCyAAIAVBqKLAgAAQnYGAgAAAC0EIIAYQlYGAgAAAC9hKBQd/AXwGfxB8Cn8jgICAgABB4AFrIgMkgICAgAAQ5YCAgAACQAJAQZgWQQgQ5ICAgAAiBEUNACACQQJ0IQUCQAJAIAJFDQAgBSEGIAEhBwNAIAcoAgBBf2oiCEHiAksNAiAEIAhBA3RqIgggCCsDAEQAAAAAAADwP6A5AwAgB0EEaiEHIAZBfGoiBg0ACwsgASAFaiEJRAAAAAAAAAAAIQpBACEGA0AgCiAEIAZqIgcrAwCgIAdBCGorAwCgIAdBEGorAwCgIAdBGGorAwCgIAdBIGorAwCgIQogBkEoaiIGQZgWRw0ACxDlgICAAAJAQZgWQQgQ4YCAgAAiC0UNACAKRAAAAAAAMGZAoCEKQQAhBwJAA0AgCyAHaiIGIAQgB2oiCCsDAEQAAAAAAADgP6AgCqOfOQMAIAdBkBZGDQEgBkEIaiAIQQhqKwMARAAAAAAAAOA/oCAKo585AwAgB0EQaiEHDAALCyAEQZgWQQgQ4oCAgAAQ5YCAgAACQEHQBEEIEOGAgIAAIgxFDQBBACEIIANBADYCzAEgAyAMNgLIASADQcoANgLEASACQQNxIQ0gAkECdiEOQQAhBEEAIQ8DQCADQoCAgICAgIDwPzcDiAEgA0KAgICAgICA8D83A4ABIANCgICAgICAgPA/NwN4IANCgICAgICAgPA/NwNwIANCgICAgICAgPA/NwNoIANCgICAgICAgPA/NwNgIANCgICAgICAgPA/NwNYIANCgICAgICAgPA/NwNQIANCgICAgICAgPA/NwNIIANCgICAgICAgPA/NwNAIANCgICAgICAgPA/NwM4IANCgICAgICAgPA/NwMwIANCgICAgICAgPA/NwMoIANCgICAgICAgPA/NwMgIANCgICAgICAgPA/NwMYIANCgICAgICAgPA/NwMQAkACQCAOIA8gDUlqIgcgBGoiECAHSQ0AIBAgAk0NAQsgBCAQIAJBuKLAgAAQnIGAgAAACwJAAkAgB0UNACAHQQJ0IQYgASAEQQJ0aiEHA0AgA0EQaiAHKAIAuEQAAAAAAADwv6BEAAAAAAAwdkCjRAAAAAAAADBAopz8AyIEQQ8gBEEPSRtBA3RqIgQgBCsDAEQAAAAAAADwP6A5AwAgB0EEaiEHIAZBfGoiBg0ACyADKwMQIhFEAAAAAAAAAACgIAMrAxgiEqAgAysDICIToCADKwMoIhSgIAMrAzAiFaAgAysDOCIWoCADKwNAIhegIAMrA0giGKAgAysDUCIZoCADKwNYIhqgIAMrA2AiG6AgAysDaCIcoCADKwNwIh2gIAMrA3giHqAgAysDgAEiH6AgAysDiAEiIKAhCgwBC0QAAAAAAAAgQCEKRAAAAAAAAOA/ISBEAAAAAAAA4D8hH0QAAAAAAADgPyEeRAAAAAAAAOA/IR1EAAAAAAAA4D8hHEQAAAAAAADgPyEbRAAAAAAAAOA/IRpEAAAAAAAA4D8hGUQAAAAAAADgPyEYRAAAAAAAAOA/IRdEAAAAAAAA4D8hFkQAAAAAAADgPyEVRAAAAAAAAOA/IRREAAAAAAAA4D8hE0QAAAAAAADgPyESRAAAAAAAAOA/IRELAkAgAygCxAEgCGtBD0sNACADQcQBaiAIQRBBCEEIELWAgIAAIAMoAsgBIQwgAygCzAEhCAsgDCAIQQN0aiIHIBEgCqOfOQMAIAdB+ABqICAgCqOfOQMAIAdB8ABqIB8gCqOfOQMAIAdB6ABqIB4gCqOfOQMAIAdB4ABqIB0gCqOfOQMAIAdB2ABqIBwgCqOfOQMAIAdB0ABqIBsgCqOfOQMAIAdByABqIBogCqOfOQMAIAdBwABqIBkgCqOfOQMAIAdBOGogGCAKo585AwAgB0EwaiAXIAqjnzkDACAHQShqIBYgCqOfOQMAIAdBIGogFSAKo585AwAgB0EYaiAUIAqjnzkDACAHQRBqIBMgCqOfOQMAIAdBCGogEiAKo585AwAgAyAIQRBqIgg2AswBIBAhBCAPQQFqIg9BBEYNBQwACwtBCEHQBBCVgYCAAAALQQhBmBYQlYGAgAAACyAIQeMCQfihwIAAEJ2BgIAAAAtBCEGYFhCVgYCAAAALIANCgICAgICAgPA/NwNYIANCgICAgICAgPA/NwNQIANCgICAgICAgPA/NwNIIANCgICAgICAgPA/NwNAIANCgICAgICAgPA/NwM4IANCgICAgICAgPA/NwMwIANCgICAgICAgPA/NwMoIANCgICAgICAgPA/NwMgIANCgICAgICAgPA/NwMYIANCgICAgICAgPA/NwMQAkACQCACDQBEAAAAAAAAFEAhCkQAAAAAAADgPyERRAAAAAAAAOA/IRJEAAAAAAAA4D8hE0QAAAAAAADgPyEURAAAAAAAAOA/IRVEAAAAAAAA4D8hFkQAAAAAAADgPyEXRAAAAAAAAOA/IRhEAAAAAAAA4D8hGUQAAAAAAADgPyEaDAELIAEhBwJAIAVBfGoiBkEEcQ0AIANBEGogASgCAEEKcEEDdGoiByAHKwMARAAAAAAAAPA/oDkDACABQQRqIQcLAkAgBkUNAANAIANBEGogBygCAEEKcEEDdGoiBiAGKwMARAAAAAAAAPA/oDkDACADQRBqIAdBBGooAgBBCnBBA3RqIgYgBisDAEQAAAAAAADwP6A5AwAgB0EIaiIHIAlHDQALCyADKwMQIhpEAAAAAAAAAACgIAMrAxgiGaAgAysDICIYoCADKwMoIhegIAMrAzAiFqAgAysDOCIVoCADKwNAIhSgIAMrA0giE6AgAysDUCISoCADKwNYIhGgIQoLAkAgAygCxAEgCGtBCUsNACADQcQBaiAIQQpBCEEIELWAgIAAIAMoAsgBIQwgAygCzAEhCAsgDCAIQQN0aiIHIBogCqOfOQMAIAdByABqIBEgCqOfOQMAIAdBwABqIBIgCqOfOQMAIAdBOGogEyAKo585AwAgB0EwaiAUIAqjnzkDACAHQShqIBUgCqOfOQMAIAdBIGogFiAKo585AwAgB0EYaiAXIAqjnzkDACAHQRBqIBggCqOfOQMAIAdBCGogGSAKo585AwAgAyAIQQpqNgIIIAMgAykCxAE3AwAQ5YCAgAACQAJAAkACQEGwBkEIEOSAgIAAIiFFDQAgArghESACRQ0BRAAAAAAAAAAAIRYgASEIA0AgFkQAAAAAAADgP6AiCiAKoCARo0QAAAAAAADwv6AiEiASRAAAAAAAAAhAoiIKokQAAAAAAADwv6BEAAAAAAAA4D+iIRMgEiASIBKiokQAAAAAAAAUQKIgCqFEAAAAAAAA4D+iIRQgCCgCACIPuCEVQQAhBiAhIQcDQCAVIAa4RAAAAAAAADdAo0QAAAAAAADwP6ChRAAAAAAAADRAoyIKIAqiRAAAAAAAAOC/ohCzgYCAACEKIAcgBysDACASIAqiIBGjoDkDACAHQQhqIgQgBCsDACATIAqiIBGjoDkDACAHQRBqIgQgBCsDACAUIAqiIBGjoDkDACAHQRhqIQcgBkHiAmoiBkGwwgBHDQALICEgD0EKcEEYbGoiByASIBGjIAcrA8AEoDkDwAQgByATIBGjIAcrA8gEoDkDyAQgByAUIBGjIAcrA9AEoDkD0AQgFkQAAAAAAADwP6AhFiAIQQRqIgggCUcNAAsgAkEDdCEHQQAhBiACQf////8ASw0CEOWAgIAAQQghBiAHQQgQ4YCAgAAiD0UNAiACQQNxIQRBACEMAkACQCACQX9qIglBA0kNACACQQJ2Qf///x9xIgdBAnQhDCAHQQR0IRBBACEIIA8hBwNAIAcgASAIaiIGKAIAuDkDACAHQQhqIAZBBGooAgC4OQMAIAdBEGogBkEIaigCALg5AwAgB0EYaiAGQQxqKAIAuDkDACAHQSBqIQcgECAIQRBqIghHDQALIARFDQELIAEgDEECdGohByAPIAxBA3RqIQYDQCAGIAcoAgC4OQMAIAdBBGohByAGQQhqIQYgBEF/aiIEDQALCyADIAI2ApgBIAMgDzYClAEgAyACNgKQASACQQNxIQYCQAJAIAlBA08NAEQAAAAAAAAAACEKQQAhBAwBCyACQfz///8AcSEIRAAAAAAAAAAAIQpBACEEIA8hBwNAIAogBysDAKAgB0EIaisDAKAgB0EQaisDAKAgB0EYaisDAKAhCiAHQSBqIQcgCCAEQQRqIgRHDQALIAZFDQQLIA8gBEEDdGohBwNAIAogBysDAKAhCiAHQQhqIQcgBkF/aiIGDQAMBAsLQQhBsAYQlYGAgAAACyADQQA2ApgBIANCgICAgIABNwKQAUQAAAAAAAAAACEKQQghDwwBCyAGIAcQlYGAgAAAC0EAIQYCQAJAAkACQAJAAkAgDyACQQN0aiAPayIHQfj///8HSw0AIAogEaMhCkEIIQwCQAJAIAINAEQAAAAAAAAAACERQQAhCUEAISJBCCEjDAELEOWAgIAAQQghBiAHQQgQ4YCAgAAiI0UNASAHQQN2IiJBA3EhCEEAIRACQAJAICJBf2oiDUEDSQ0AICJB/P///wBxIQlBACEHQQAhEANAICMgB2oiBiAPIAdqIgQrAwAgCqEiESARojkDACAGQQhqIARBCGorAwAgCqEiESARojkDACAGQRBqIARBEGorAwAgCqEiESARojkDACAGQRhqIARBGGorAwAgCqEiESARojkDACAHQSBqIQcgCSAQQQRqIhBHDQALIAhFDQELIA8gEEEDdCIGaiEHICMgBmohBgNAIAYgBysDACAKoSIRIBGiOQMAIAdBCGohByAGQQhqIQYgCEF/aiIIDQALCyAiQQNxIQYCQAJAAkAgDUEDTw0ARAAAAAAAAAAAIRFBACEEDAELICJB/P///wBxIQhEAAAAAAAAAAAhEUEAIQQgIyEHA0AgESAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCERIAdBIGohByAIIARBBGoiBEcNAAsgBkUNAQsgIyAEQQN0aiEHA0AgESAHKwMAoCERIAdBCGohByAGQX9qIgYNAAsLIAMoApgBIQkgAygClAEhDwsCQCAJRQ0AEOWAgIAAIAlBA3QiB0EIEOGAgIAAIgxFDQJEAAAAAAAA8D8gESAiuKOfIhEgESARYhsiEUQAAAAAAADwPyARRAAAAAAAAPA/ZBshEUEAIQYCQCAJQQFGDQAgCUEBcSENIAlBfnEhEEEAIQdBACEGA0AgDCAHaiIEIA8gB2oiCCsDACAKoSARozkDACAEQQhqIAhBCGorAwAgCqEgEaM5AwAgB0EQaiEHIBAgBkECaiIGRw0ACyANRQ0BCyAMIAZBA3QiB2ogDyAHaisDACAKoSARozkDAAsgAyAJNgKkASADIAw2AqABIAMgCTYCnAEgA0EANgKwASADQoCAgICAATcCqAEgA0KAgICAgAE3AhAgA0EAKQKIosCAADcCGCADQQApApCiwIAANwIgIANBACkCmKLAgAA3AiggA0EAKQKgosCAADcCMCADQRBqQQhqISRBACElA0AgAyAkICVBAnRqKAIAIg02ArQBIAMgAiANayImNgLQASADQQA2AswBIAMgA0G0AWo2AsgBIAMgA0GQAWo2AsQBIANBuAFqIANBxAFqEIiAgIAAIAMgJjYC0AEgA0EANgLMASADIANBtAFqNgLIASADIANBnAFqNgLEASADQdQBaiADQcQBahCJgICAACADKAK8ASEQQQghDAJAIAMoAsABIg5FDQAQ5YCAgAAgDkEDdCIHQQgQ4YCAgAAiDEUNBCAOQQNxIQhBACEPAkAgDkEESQ0AIA5BfHEhCUEAIQdBACEPA0AgDCAHaiIGIBAgB2oiBCsDAJk5AwAgBkEIaiAEQQhqKwMAmTkDACAGQRBqIARBEGorAwCZOQMAIAZBGGogBEEYaisDAJk5AwAgB0EgaiEHIAkgD0EEaiIPRw0ACyAIRQ0BCyAPQQN0IQcDQCAMIAdqIBAgB2orAwCZOQMAIAdBCGohByAIQX9qIggNAAsLRAAAAAAAAAAAIQogAygC2AEhJ0QAAAAAAAAAACERAkAgAygC3AEiKEUNACAoQQNxIQYCQAJAIChBBE8NAEQAAAAAAAAAACERQQAhBAwBCyAoQXxxIQhEAAAAAAAAAAAhEUEAIQQgJyEHA0AgESAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCERIAdBIGohByAIIARBBGoiBEcNAAsgBkUNAQsgJyAEQQN0aiEHA0AgESAHKwMAoCERIAdBCGohByAGQX9qIgYNAAsLAkAgDkUNACAOQQNxIQYCQAJAIA5BBE8NAEQAAAAAAAAAACEKQQAhBAwBCyAOQXxxIQhEAAAAAAAAAAAhCkEAIQQgDCEHA0AgCiAHKwMAoCAHQQhqKwMAoCAHQRBqKwMAoCAHQRhqKwMAoCEKIAdBIGohByAIIARBBGoiBEcNAAsgBkUNAQsgDCAEQQN0aiEHA0AgCiAHKwMAoCEKIAdBCGohByAGQX9qIgYNAAsLAkACQCACIA1HDQBBACEGRAAAAAAAAAAAICa4IhKjIhMhFCATIRUMAQsgDiAmQX9qTQ0FICZBA3EhCUEAIQ9BACEGAkACQCAmQQRJIikNACAmQXxxIQRBACEPIBAhB0EAIQYDQCAPIAcrAwBEAAAAAAAAAABkaiAHQQhqKwMARAAAAAAAAAAAZGogB0EQaisDAEQAAAAAAAAAAGRqIAdBGGorAwBEAAAAAAAAAABkaiEPIAdBIGohByAEIAZBBGoiBkcNAAsgCUUNAQsgECAGQQN0aiEHIAkhBgNAIA8gBysDAEQAAAAAAAAAAGRqIQ8gB0EIaiEHIAZBf2oiBg0ACwsgJkEDcSEqQQAhBEEAIQYCQAJAICkNACAmQXxxIQhBACEEIBAhB0EAIQYDQCAEIAcrAwBEAAAAAAAAAABhaiAHQQhqKwMARAAAAAAAAAAAYWogB0EQaisDAEQAAAAAAAAAAGFqIAdBGGorAwBEAAAAAAAAAABhaiEEIAdBIGohByAIIAZBBGoiBkcNAAsgKkUNAQsgECAGQQN0aiEHIAkhBgNAIAQgBysDAEQAAAAAAAAAAGFqIQQgB0EIaiEHIAZBf2oiBg0ACwtBACEIQQAhBgJAAkAgKQ0AICZBfHEhDUEAIQggECEHQQAhBgNAIAggBysDAJlEAAAAAAAAFEBlaiAHQQhqKwMAmUQAAAAAAAAUQGVqIAdBEGorAwCZRAAAAAAAABRAZWogB0EYaisDAJlEAAAAAAAAFEBlaiEIIAdBIGohByANIAZBBGoiBkcNAAsgKkUNAQsgECAGQQN0aiEHIAkhBgNAIAggBysDAJlEAAAAAAAAFEBlaiEIIAdBCGohByAGQX9qIgYNAAsLQQAhBkEAIQ0CQAJAICkNACAmQXxxISlBACEGIBAhB0EAIQ0DQCAGIAcrAwCZRAAAAAAAADRAZWogB0EIaisDAJlEAAAAAAAANEBlaiAHQRBqKwMAmUQAAAAAAAA0QGVqIAdBGGorAwCZRAAAAAAAADRAZWohBiAHQSBqIQcgKSANQQRqIg1HDQALICpFDQELIBAgDUEDdGohBwNAIAYgBysDAJlEAAAAAAAANEBlaiEGIAdBCGohByAJQX9qIgkNAAsLIAi4ICa4IhKjIRMgBLggEqMhFSAPuCASoyEUCyARICi4oyERIAogDrijRAAAAAAAMHZAoyEKIAa4IBKjIRICQCADKAKoASADKAKwASIGa0EFSw0AIANBqAFqIAZBBkEIQQgQtYCAgAAgAygCsAEhBgsgAygCrAEgBkEDdGoiByASOQMoIAcgEzkDICAHIBU5AxggByAUOQMQIAcgCjkDCCAHIBE5AwAgAyAGQQZqNgKwAQJAIA5FDQAgDCAOQQN0QQgQ4oCAgAALAkAgAygC1AEiB0UNACAnIAdBA3RBCBDigICAAAsCQCADKAK4ASIHRQ0AIBAgB0EDdEEIEOKAgIAACyAlQQFqIiVBCEcNAAsgAkUNBBDlgICAAAJAAkACQAJAIAVBBBDhgICAACIORQ0AIAJBf2oiEA0BQQAhBAwCC0EEIAUQlYGAgAAACyACQQFxIQwgAkH+////AXEhD0EAIQQgDiEHIAEhBgNAIAcgBigCAEEDdEF4akHjAm4iCEEHIAhBB0kbNgIAIAdBBGogBkEEaigCAEEDdEF4akHjAm4iCEEHIAhBB0kbNgIAIAdBCGohByAGQQhqIQYgDyAEQQJqIgRHDQALIAxFDQELIA4gBEECdCIHaiABIAdqKAIAQQN0QXhqQeMCbiIHQQcgB0EHSRs2AgALIA4gAkEIIANBqAFqEN+AgIAAEOWAgIAAAkACQAJAIAVBBBDhgICAACINRQ0AIBANAUEAIQQMAgtBBCAFEJWBgIAAAAsgAkEBcSEPIAJB/v///wFxIQhBACEEIA0hByABIQYDQCAHIAYoAgBBCnA2AgAgB0EEaiAGQQRqKAIAQQpwNgIAIAdBCGohByAGQQhqIQYgCCAEQQJqIgRHDQALIA9FDQYLIA0gBEECdCIHaiABIAdqKAIAQQpwNgIADAULIAYgBxCVgYCAAAALQQggBxCVgYCAAAALQQggBxCVgYCAAAALIA4gDkGoocCAABCdgYCAAAALQQQhDkEEQQBBCCADQagBahDfgICAAEEEIQ0LIA0gAkEKIANBqAFqEN+AgIAAIAMgAkF/aiIJNgIYIANBADYCFCADIANBkAFqNgIQIANB1AFqIANBEGoQioCAgAAgAyAJNgIYIANBADYCFCADIANBnAFqNgIQIANBxAFqIANBEGoQi4CAgAACQAJAAkACQAJAAkACQAJAAkACQAJAIAJBfmoiDA0ARAAAAAAAAPh/IRFEAAAAAAAA+H8hEgwBCwJAIAMoAtwBIgcgB0EAR2siBiACQX1qIiZNDQAgAygC2AEiKSsDACEKAkACQAJAICYNAEEAIQggCiERQQAhBAwBCyACQQFxISggKUEIaiEHIAxBfnEhEEEAIQggCiERQQAhBANAIAggESIRRAAAAAAAAAAAZCIGIBFEAAAAAAAAAABjIAcrAwAiEUQAAAAAAAAAAGNBf3MiD3MgBkEBc3EgEUQAAAAAAAAAAGQiBhtqIAYgDyAHQQhqKwMAIhFEAAAAAAAAAABjcyAGQQFzcSARRAAAAAAAAAAAZBtqIQggB0EQaiEHIBAgBEECaiIERw0ACyAoRQ0BCyAIIBFEAAAAAAAAAABkIgcgKSAEQQN0aisDCCISRAAAAAAAAAAAYyARRAAAAAAAAAAAY3NBf3MgB0EBc3EgEkQAAAAAAAAAAGQbaiEICyAMQQNxIQRBACEGAkACQAJAICZBA08NAEEAIQ8MAQsgKUEgaiEHIAxBfHEhEEEAIQZBACEPA0AgBiAHQWhqKwMAIhEgCmFqIAdBcGorAwAiCiARYWogB0F4aisDACIRIAphaiAHKwMAIgogEWFqIQYgB0EgaiEHIBAgD0EEaiIPRw0ACyAERQ0BCyAPQQN0IClqQQhqIQcDQCAGIAcrAwAiESAKYWohBiAHQQhqIQcgESEKIARBf2oiBA0ACwsgBrggDLgiCqMhESAIuCAKoyESIAkNAUEAIQZEAAAAAAAAAAAhCkQAAAAAAAD4fyETRAAAAAAAAPh/IRQMAgsgBkEBaiAHQbihwIAAEJ2BgIAAAAsgAiACIAwgAiAMSRsiBiACIAJBAEdrIgcgBiAHSRtGDQIgByAMTQ0BIAEoAgAhBgJAAkACQCAMDQBBACEPQQAhBAwBCyAJQQFxISkgAUEEaiEHIAlBfnEhEEEAIQ9BACEEA0AgDyAGQQpwIAcoAgBBCnAiCEZqIAggB0EEaigCACIGQQpwRmohDyAHQQhqIQcgECAEQQJqIgRHDQALIClFDQELIA8gBkEKcCABIARBAnRqKAIEQQpwRmohDwsgAygCzAEiByAMTQ0IIAlBA3EhCEEAIQQgAygCyAEhKUEAIQYCQAJAIAxBA0kNACAJQXxxIRBBACEEICkhB0EAIQYDQCAEIAcrAwBEAAAAAAAA8D9kaiAHQQhqKwMARAAAAAAAAPA/ZGogB0EQaisDAEQAAAAAAADwP2RqIAdBGGorAwBEAAAAAAAA8D9kaiEEIAdBIGohByAQIAZBBGoiBkcNAAsgCEUNAQsgKSAGQQN0aiEHIAghBgNAIAQgBysDAEQAAAAAAADwP2RqIQQgB0EIaiEHIAZBf2oiBg0ACwsgCbghCiAPuCETQQAhBkEAIQ8CQAJAIAxBA0kNACAJQQNxIQwgCUF8cSEQQQAhBiApIQdBACEPA0AgBiAHKwMARAAAAAAAAABAZGogB0EIaisDAEQAAAAAAAAAQGRqIAdBEGorAwBEAAAAAAAAAEBkaiAHQRhqKwMARAAAAAAAAABAZGohBiAHQSBqIQcgECAPQQRqIg9HDQALIAxFDQELICkgD0EDdGohBwNAIAYgBysDAEQAAAAAAAAAQGRqIQYgB0EIaiEHIAhBf2oiCA0ACwsgEyAKoyEUIAS4IAqjIRMLIAa4IAqjIQpBBCEQAkAgAygCqAEgAygCsAEiBmtBBEsNACADQagBaiAGQQVBCEEIELWAgIAAIAMoArABIQYLIAMoAqwBIAZBA3RqIgcgCjkDICAHIBM5AxggByAUOQMQIAcgETkDCCAHIBI5AwAgAyAGQQVqNgKwAUQAAAAAAAAAACEKIAJFDQYQ5YCAgAAgBUEEEOGAgIAAIhBFDQIgCQ0DQQAhBAwECyAHQQFqIAJB2KHAgAAQnYGAgAAACyACIAJByKHAgAAQnYGAgAAAC0EEIAUQlYGAgAAACyACQQFxIQwgAkH+////AXEhD0EAIQQgECEHIAEhBgNAIAcgBigCAEEEdEFwakHjAm4iCEEPIAhBD0kbNgIAIAdBBGogBkEEaigCAEEEdEFwakHjAm4iCEEPIAhBD0kbNgIAIAdBCGohByAGQQhqIQYgDyAEQQJqIgRHDQALIAxFDQELIBAgBEECdCIHaiABIAdqKAIAQQR0QXBqQeMCbiIHQQ8gB0EPSRs2AgALIAJBBEkNACACQQFqIQYgEEEMaiEHIBAoAgAhBEQAAAAAAAAAACEKA0AgBEEPcSEIIApBASAHQXhqKAIAIgRBD3F0QQEgCHRyQQEgB0F8ai8BAEEPcXRyQQEgBy8BAEEPcXRyabhEAAAAAAAA0D+ioCEKIAdBBGohByAGQX9qIgZBBEsNAAsLIAogAkF9arijIQoCQCADKAKwASIMIAMoAqgBRw0AIANBqAFqELmAgIAACyADKAKsASAMQQN0aiAKOQMAIAMgDEEBaiIJNgKwAUQAAAAAAAAAACEKAkAgAkEISQ0AIAJBAWohBiAQKAIAIQREAAAAAAAAAAAhCiAQIQcDQCAEQQ9xIQggCkEBIAdBBGoiDygCACIEQQ9xdEEBIAh0ckEBIAdBCGovAQBBD3F0ckEBIAdBDGovAQBBD3F0ckEBIAdBEGovAQBBD3F0ckEBIAdBFGovAQBBD3F0ckEBIAdBGGovAQBBD3F0ckEBIAdBHGovAQBBD3F0ckH//wNxabhEAAAAAAAAwD+ioCEKIA8hByAGQX9qIgZBCEsNAAsLIAogAkF5arijIQoCQCAJIAMoAqgBRw0AIANBqAFqELmAgIAACyADKAKsASAJQQN0aiAKOQMAIAMgDEECaiIJNgKwAUQAAAAAAAAAACEKAkAgAkEQSQ0AIAJBAWohBiAQKAIAIQREAAAAAAAAAAAhCiAQIQcDQCAEQQ9xIQggCkEBIAdBBGoiDygCACIEQQ9xdEEBIAh0ckEBIAdBCGovAQBBD3F0ckEBIAdBDGovAQBBD3F0ckEBIAdBEGovAQBBD3F0ckEBIAdBFGovAQBBD3F0ckEBIAdBGGovAQBBD3F0ckEBIAdBHGovAQBBD3F0ckEBIAdBIGovAQBBD3F0ckEBIAdBJGovAQBBD3F0ckEBIAdBKGovAQBBD3F0ckEBIAdBLGovAQBBD3F0ckEBIAdBMGovAQBBD3F0ckEBIAdBNGovAQBBD3F0ckEBIAdBOGovAQBBD3F0ckEBIAdBPGovAQBBD3F0ckH//wNxabhEAAAAAAAAsD+ioCEKIA8hByAGQX9qIgZBEEsNAAsLAkAgCSADKAKoAUcNACADQagBahC5gICAAAsgAygCrAEgCUEDdGogCiACQXFquKM5AwAgACAMQQNqIgc2AiwgACADKQKoATcCJCADIAc2ArABAkAgAkUNACAQIAJBAnRBBBDigICAAAsCQCADKALEASIHRQ0AIAMoAsgBIAdBA3RBCBDigICAAAsCQCADKALUASIHRQ0AIAMoAtgBIAdBA3RBCBDigICAAAsCQCACRQ0AIA0gAkECdCIHQQQQ4oCAgAAgDiAHQQQQ4oCAgAALAkAgAygCnAEiB0UNACADKAKgASAHQQN0QQgQ4oCAgAALICMgIkEDdEEIEOKAgIAAAkAgAygCkAEiB0UNACADKAKUASAHQQN0QQgQ4oCAgAALIABB4wI2AgggACALNgIEIABB4wI2AgAgACADKQMANwIMIAAgAygCCDYCFCAAQeYANgIgIAAgITYCHCAAQeYANgIYIANB4AFqJICAgIAADwsgByAHQeihwIAAEJ2BgIAAAAsNACAAIAEQ84CAgAAPCw8AIAAgASACEPeAgIAADwsRACAAIAEgAiADEPmAgIAADwsNACAAIAEQ/YCAgAAPCwMADwsJABD2gICAAAALrQEBAX8jgICAgABBEGsiBSSAgICAAAJAIAIgAWoiASACTw0AQQBBABCVgYCAAAALIAVBBGogACgCACICIAAoAgQgASACQQF0IgIgASACSxsiAkEIQQQgBEEBRhsiASACIAFLGyICIAMgBBDvgICAAAJAIAUoAgRBAUcNACAFKAIIIAUoAgwQlYGAgAAACyAFKAIIIQQgACACNgIAIAAgBDYCBCAFQRBqJICAgIAACxsAAkAgAEF/akF+Tw0AIAEgAEEBEOKAgIAACwsgAQF/AkAgACgCACIBRQ0AIAAoAgQgAUEBEOKAgIAACwsiAQF/AkAgACgCACIBQQFIDQAgACgCBCABQQEQ4oCAgAALCwsAIAAQ7ICAgAAACywAIAAoAgAgACgCBEEAKALwqsCAACIAQYSAgIAAIAAbEYGAgIAAgICAgAAACwsAIAAQ7oCAgAAAC5YBAQN/I4CAgIAAQRBrIgEkgICAgAACQCAAKAIAIgIoAgQiA0EBcUUNACACKAIAIQIgASADQQF2NgIEIAEgAjYCACABQeCiwIAAIAAoAgQgACgCCCIALQAIIAAtAAkQ8ICAgAAACyABQX82AgAgASAANgIMIAFB/KLAgAAgACgCBCAAKAIIIgAtAAggAC0ACRDwgICAAAALtgECAn8BfkEBIQZBBCEHAkACQCAFrSADrX4iCEIgiKdFDQBBACEDDAELAkAgCKciA0GAgICAeCAEa00NAEEAIQMMAQsCQAJAAkACQCABRQ0AIAIgBSABbCAEIAMQ44CAgAAhBwwBCwJAIAMNACAEIQcMAgsQ5YCAgAAgAyAEEOGAgIAAIQcLIAcNACAAIAQ2AgQMAQsgACAHNgIEQQAhBgtBCCEHCyAAIAdqIAM2AgAgACAGNgIAC9ICAQN/I4CAgIAAQSBrIgUkgICAgAACQAJAAkACQAJAAkACQAJAQQEQgYGAgABB/wFxDgMEAQABC0EAKAL0qsCAACIGQX9MDQMgBkEBaiIHIAZIDQRBACAHNgL0qsCAAEEAKAL4qsCAAEUNASAFQQhqIAAgASgCFBGBgICAAICAgIAAIAUgBDoAHSAFIAM6ABwgBSACNgIYIAUgBSkDCDcCEEEAKAL4qsCAACAFQRBqQQAoAvyqwIAAKAIUEYGAgIAAgICAgAAMAgsgBSAAIAEoAhgRgYCAgACAgICAAAALQX8gBRDogICAAAtBAEEAKAL0qsCAACIFQX9qNgL0qsCAACAFQQBMDQJBAEEAOgDUqsCAACADDQMLAAtBuKTAgABBHEHUpMCAABCqgYCAAAALQZClwIAAQc0AQbilwIAAEJuBgIAAAAsgACABEPKAgIAAAAsNAEEAQQE6AMiuwIAACw4AIAAgARDmgICAABoACx8AAkAgAUEJSQ0AIAEgABD0gICAAA8LIAAQ9YCAgAAL+wIBBX9BACECAkAgAUHN/3sgAEEQIABBEEsbIgBrTw0AIABBECABQQtqQXhxIAFBC0kbIgNqQQxqEPWAgIAAIgFFDQAgAUF4aiECAkACQCAAQX9qIgQgAXENACACIQAMAQsgAUF8aiIFKAIAIgZBeHEgBCABakEAIABrcUF4aiIBQQAgACABIAJrQRBLG2oiACACayIBayEEAkAgBkEDcUUNACAAIAQgACgCBEEBcXJBAnI2AgQgACAEaiIEIAQoAgRBAXI2AgQgBSABIAUoAgBBAXFyQQJyNgIAIAIgAWoiBCAEKAIEQQFyNgIEIAIgARD7gICAAAwBCyACKAIAIQIgACAENgIEIAAgAiABajYCAAsCQCAAKAIEIgFBA3FFDQAgAUF4cSICIANBEGpNDQAgACADIAFBAXFyQQJyNgIEIAAgA2oiASACIANrIgNBA3I2AgQgACACaiICIAIoAgRBAXI2AgQgASADEPuAgIAACyAAQQhqIQILIAIL6ycCCX8BfiOAgICAAEEQayIBJICAgIAAAkACQAJAAkAgAEH1AUkNAAJAIABBzP97TQ0AQQAhAAwECyAAQQtqIgJBeHEhA0EAKAKgrsCAACIERQ0CQR8hBSAAQfX//wdPDQEgA0EmIAJBCHZnIgBrdkEBcSAAQQF0a0E+aiEFDAELAkACQAJAAkACQAJAQQAoApyuwIAAIgZBECAAQQtqQfgDcSAAQQtJGyIDQQN2IgJ2IgBBA3FFDQAgAEF/c0EBcSACaiIHQQN0IgNBlKzAgABqIgAgA0GcrMCAAGooAgAiAigCCCIIRg0BIAggADYCDCAAIAg2AggMAgsgA0EAKAKkrsCAAE0NBiAADQJBACgCoK7AgAAiAEUNBiAAaEECdEGEq8CAAGooAgAiCCgCBEF4cSADayECIAghBgNAAkAgCCgCECIADQAgCCgCFCIADQAgBigCGCEFAkACQAJAIAYoAgwiACAGRw0AIAZBFEEQIAYoAhQiABtqKAIAIggNAUEAIQAMAgsgBigCCCIIIAA2AgwgACAINgIIDAELIAZBFGogBkEQaiAAGyEHA0AgByEJIAgiAEEUaiAAQRBqIAAoAhQiCBshByAAQRRBECAIG2ooAgAiCA0ACyAJQQA2AgALIAVFDQYCQAJAIAYgBigCHEECdEGEq8CAAGoiCCgCAEYNAAJAIAUoAhAgBkYNACAFIAA2AhQgAA0CDAkLIAUgADYCECAADQEMCAsgCCAANgIAIABFDQYLIAAgBTYCGAJAIAYoAhAiCEUNACAAIAg2AhAgCCAANgIYCyAGKAIUIghFDQYgACAINgIUIAggADYCGAwGCyAAKAIEQXhxIANrIgggAiAIIAJJIggbIQIgACAGIAgbIQYgACEIDAALC0EAIAZBfiAHd3E2ApyuwIAACyACQQhqIQAgAiADQQNyNgIEIAIgA2oiAyADKAIEQQFyNgIEDAULAkACQCAAIAJ0QQIgAnQiAEEAIABrcnFoIglBA3QiAkGUrMCAAGoiCCACQZyswIAAaigCACIAKAIIIgdGDQAgByAINgIMIAggBzYCCAwBC0EAIAZBfiAJd3E2ApyuwIAACyAAIANBA3I2AgQgACADaiIGIAIgA2siCEEBcjYCBCAAIAJqIAg2AgACQEEAKAKkrsCAACICRQ0AQQAoAqyuwIAAIQMCQAJAQQAoApyuwIAAIgdBASACQQN2dCIJcQ0AQQAgByAJcjYCnK7AgAAgAkF4cUGUrMCAAGoiAiEHDAELIAJBeHEiAkGUrMCAAGohByACQZyswIAAaigCACECCyAHIAM2AgggAiADNgIMIAMgBzYCDCADIAI2AggLIABBCGohAEEAIAY2AqyuwIAAQQAgCDYCpK7AgAAMBAtBAEEAKAKgrsCAAEF+IAYoAhx3cTYCoK7AgAALAkACQAJAIAJBEEkNACAGIANBA3I2AgQgBiADaiIIIAJBAXI2AgQgCCACaiACNgIAQQAoAqSuwIAAIgdFDQFBACgCrK7AgAAhAAJAAkBBACgCnK7AgAAiCUEBIAdBA3Z0IgVxDQBBACAJIAVyNgKcrsCAACAHQXhxQZSswIAAaiIHIQkMAQsgB0F4cSIHQZSswIAAaiEJIAdBnKzAgABqKAIAIQcLIAkgADYCCCAHIAA2AgwgACAJNgIMIAAgBzYCCAwBCyAGIAIgA2oiAEEDcjYCBCAGIABqIgAgACgCBEEBcjYCBAwBC0EAIAg2AqyuwIAAQQAgAjYCpK7AgAALIAZBCGoiAEUNAQwCC0EAIANrIQICQAJAAkACQCAFQQJ0QYSrwIAAaigCACIGDQBBACEIQQAhAAwBC0EAIQggA0EAQRkgBUEBdmsgBUEfRht0IQdBACEAA0ACQCAGIgYoAgRBeHEiCSADSQ0AIAkgA2siCSACTw0AIAYhCCAJIQIgCQ0AQQAhAiAGIQAgBiEIDAMLIAYoAhQiCSAAIAkgBiAHQR12QQRxaigCECIGRxsgACAJGyEAIAdBAXQhByAGDQALCwJAIAAgCHINAEEAIQhBAiAFdCIAQQAgAGtyIARxIgBFDQMgAGhBAnRBhKvAgABqKAIAIQALIABFDQELA0AgACgCBEF4cSIGIANrIgcgAiAHIAJJIgkbIQUgBiADSSEHIAAgCCAJGyEJAkAgACgCECIGDQAgACgCFCEGCyACIAUgBxshAiAIIAkgBxshCCAGIQAgBg0ACwsgCEUNAAJAQQAoAqSuwIAAIgAgA0kNACACIAAgA2tPDQELIAgoAhghBQJAAkACQCAIKAIMIgAgCEcNACAIQRRBECAIKAIUIgAbaigCACIGDQFBACEADAILIAgoAggiBiAANgIMIAAgBjYCCAwBCyAIQRRqIAhBEGogABshBwNAIAchCSAGIgBBFGogAEEQaiAAKAIUIgYbIQcgAEEUQRAgBhtqKAIAIgYNAAsgCUEANgIACwJAIAVFDQACQAJAAkAgCCAIKAIcQQJ0QYSrwIAAaiIGKAIARg0AAkAgBSgCECAIRg0AIAUgADYCFCAADQIMBAsgBSAANgIQIAANAQwDCyAGIAA2AgAgAEUNAQsgACAFNgIYAkAgCCgCECIGRQ0AIAAgBjYCECAGIAA2AhgLIAgoAhQiBkUNASAAIAY2AhQgBiAANgIYDAELQQBBACgCoK7AgABBfiAIKAIcd3E2AqCuwIAACwJAAkAgAkEQSQ0AIAggA0EDcjYCBCAIIANqIgAgAkEBcjYCBCAAIAJqIAI2AgACQCACQYACSQ0AIAAgAhCAgYCAAAwCCwJAAkBBACgCnK7AgAAiBkEBIAJBA3Z0IgdxDQBBACAGIAdyNgKcrsCAACACQfgBcUGUrMCAAGoiAiEGDAELIAJB+AFxIgJBlKzAgABqIQYgAkGcrMCAAGooAgAhAgsgBiAANgIIIAIgADYCDCAAIAY2AgwgACACNgIIDAELIAggAiADaiIAQQNyNgIEIAggAGoiACAAKAIEQQFyNgIECyAIQQhqIgANAQsCQAJAAkACQAJAAkBBACgCpK7AgAAiACADTw0AAkBBACgCqK7AgAAiACADSw0AIAFBBGpByK7AgAAgA0GvgARqQYCAfHEQkoGAgAACQCABKAIEIgYNAEEAIQAMCAsgASgCDCEFQQBBACgCtK7AgAAgASgCCCIJaiIANgK0rsCAAEEAIABBACgCuK7AgAAiAiAAIAJLGzYCuK7AgAACQAJAAkBBACgCsK7AgAAiAkUNAEGErMCAACEAA0AgBiAAKAIAIgggACgCBCIHakYNAiAAKAIIIgANAAwDCwsCQAJAQQAoAsCuwIAAIgBFDQAgBiAATw0BC0EAIAY2AsCuwIAAC0EAQf8fNgLErsCAAEEAIAU2ApCswIAAQQAgCTYCiKzAgABBACAGNgKErMCAAEEAQZSswIAANgKgrMCAAEEAQZyswIAANgKorMCAAEEAQZSswIAANgKcrMCAAEEAQaSswIAANgKwrMCAAEEAQZyswIAANgKkrMCAAEEAQayswIAANgK4rMCAAEEAQaSswIAANgKsrMCAAEEAQbSswIAANgLArMCAAEEAQayswIAANgK0rMCAAEEAQbyswIAANgLIrMCAAEEAQbSswIAANgK8rMCAAEEAQcSswIAANgLQrMCAAEEAQbyswIAANgLErMCAAEEAQcyswIAANgLYrMCAAEEAQcSswIAANgLMrMCAAEEAQdSswIAANgLgrMCAAEEAQcyswIAANgLUrMCAAEEAQdSswIAANgLcrMCAAEEAQdyswIAANgLorMCAAEEAQdyswIAANgLkrMCAAEEAQeSswIAANgLwrMCAAEEAQeSswIAANgLsrMCAAEEAQeyswIAANgL4rMCAAEEAQeyswIAANgL0rMCAAEEAQfSswIAANgKArcCAAEEAQfSswIAANgL8rMCAAEEAQfyswIAANgKIrcCAAEEAQfyswIAANgKErcCAAEEAQYStwIAANgKQrcCAAEEAQYStwIAANgKMrcCAAEEAQYytwIAANgKYrcCAAEEAQYytwIAANgKUrcCAAEEAQZStwIAANgKgrcCAAEEAQZytwIAANgKorcCAAEEAQZStwIAANgKcrcCAAEEAQaStwIAANgKwrcCAAEEAQZytwIAANgKkrcCAAEEAQaytwIAANgK4rcCAAEEAQaStwIAANgKsrcCAAEEAQbStwIAANgLArcCAAEEAQaytwIAANgK0rcCAAEEAQbytwIAANgLIrcCAAEEAQbStwIAANgK8rcCAAEEAQcStwIAANgLQrcCAAEEAQbytwIAANgLErcCAAEEAQcytwIAANgLYrcCAAEEAQcStwIAANgLMrcCAAEEAQdStwIAANgLgrcCAAEEAQcytwIAANgLUrcCAAEEAQdytwIAANgLorcCAAEEAQdStwIAANgLcrcCAAEEAQeStwIAANgLwrcCAAEEAQdytwIAANgLkrcCAAEEAQeytwIAANgL4rcCAAEEAQeStwIAANgLsrcCAAEEAQfStwIAANgKArsCAAEEAQeytwIAANgL0rcCAAEEAQfytwIAANgKIrsCAAEEAQfStwIAANgL8rcCAAEEAQYSuwIAANgKQrsCAAEEAQfytwIAANgKErsCAAEEAQYyuwIAANgKYrsCAAEEAQYSuwIAANgKMrsCAAEEAIAZBD2pBeHEiAEF4aiICNgKwrsCAAEEAQYyuwIAANgKUrsCAAEEAIAYgAGsgCUFYaiIAakEIaiIINgKorsCAACACIAhBAXI2AgQgBiAAakEoNgIEQQBBgICAATYCvK7AgAAMCAsgAiAGTw0AIAggAksNACAAKAIMIghBAXENACAIQQF2IAVGDQMLQQBBACgCwK7AgAAiACAGIAAgBkkbNgLArsCAACAGIAlqIQhBhKzAgAAhAAJAAkACQANAIAAoAgAiByAIRg0BIAAoAggiAA0ADAILCyAAKAIMIghBAXENACAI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v39KaiANQQFqLAAAQb9/SmogDUECaiwAAEG/f0pqIA1BA2osAABBv39KaiEHIAwgC0EEaiILRw0ACyAKRQ0BCyACIAtqIQ0DQCAHIA0sAABBv39KaiEHIA1BAWohDSAKQX9qIgoNAAsLIAcgCWohCQsgCEEtIAEbIQwCQAJAIAkgAC8BDCIBTw0AAkACQAJAIAZBgICACHENACABIAlrIQhBACEHQQAhAQJAAkACQCAGQR12QQNxDgQCAAEAAgsgCCEBDAELIAhB/v8DcUEBdiEBCyAGQf///wBxIQkgACgCBCELIAAoAgAhCgNAIAdB//8DcSABQf//A3FPDQJBASENIAdBAWohByAKIAkgCygCEBGDgICAAICAgIAARQ0ADAULCyAAIAApAggiDqdBgICA/3lxQbCAgIACcjYCCEEBIQ0gACgCACIKIAAoAgQiCyAMIAIgAxCigYCAAA0DQQAhByABIAlrQf//A3EhAgNAIAdB//8DcSACTw0CQQEhDSAHQQFqIQcgCkEwIAsoAhARg4CAgACAgICAAEUNAAwECwtBASENIAogCyAMIAIgAxCigYCAAA0CIAogBCAFIAsoAgwRgoCAgACAgICAAA0CQQAhByAIIAFrQf//A3EhAANAIAdB//8DcSICIABJIQ0gAiAATw0DIAdBAWohByAKIAkgCygCEBGDgICAAICAgIAARQ0ADAMLC0EBIQ0gCiAEIAUgCygCDBGCgICAAICAgIAADQEgACAONwIIQQAPC0EBIQ0gACgCACIHIAAoAgQiCiAMIAIgAxCigYCAAA0AIAcgBCAFIAooAgwRgoCAgACAgICAACENCyANC+sGAQh/AkACQCABIABBA2pBfHEiAiAAayIDSQ0AIAEgA2siBEECdiIFRQ0AIARBA3EhBkEAIQdBACEBAkAgAiAARg0AQQAhCEEAIQECQCAAIAJrIglBfEsNAEEAIQhBACEBA0AgASAAIAhqIgIsAABBv39KaiACQQFqLAAAQb9/SmogAkECaiwAAEG/f0pqIAJBA2osAABBv39KaiEBIAhBBGoiCA0ACwsgACAIaiECA0AgASACLAAAQb9/SmohASACQQFqIQIgCUEBaiIJDQALCyAAIANqIQkCQCAGRQ0AIAkgBEH8////B3FqIgIsAABBv39KIQcgBkEBRg0AIAcgAiwAAUG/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AykDaCECIAMpA2AhAAJAIAYgAWoiBkE+TQ0AAkAgASAFakG/f2oiAUE/bkEBcQ0AIANB0ABqIAogBCACQgAQr4GAgAAgBkFBaiEGIAMpA1ggAEIBiHwhAiADKQNQIQALIAFBP0kNAANAIANBwABqIAogBCACQgAQr4GAgAAgA0EwaiAKIAQgAEIBiCADKQNIfEIAEK+BgIAAIAMpAzggAykDQEIBiHwhAiADKQMwIQAgBkGCf2oiBkE+Sw0ACwsgA0EgaiAAIAIgBhC2gYCAACADQRBqIAogBCACIAZBP3OtiEIAEK+BgIAAIAMgAykDGCADKQMoQv///////////wCDfCADKQMQIgIgAykDIEJ+g3wgAlStfEICfEIAIAlCABCvgYCAACADKQMIIgJCACAIIAggAlYbfSAHiCECDAELQgAhAiABQcAATw0AIAQgACABrYaDIQILIANBkAFqJICAgIAAIAIPCwAL7QQDAX8HfgR/I4CAgIAAQSBrIgIkgICAgAACQAJAAkACQAJAIAC9IgNCgICAgICAgPj/AINCgICAgICAgPj/AFENAEIAIAG9IgR9QoCAgICAgID4/wCDUA0AIANC////////////AIMiBSAEQv///////////wCDIgZUDQQCQCAFQgAgBUKAgICAgICAeHwiBCAEIAVWGyIHQoCAgICAgID4/wCDfSIFIAZCACAGQoCAgICAgIB4fCIEIAQgBlYbIghCgICAgICAgPj/AIMiCX0iBEIBhlQNACAGIAlRDQIgBSAEgiEFCwJAIAdCNIgiBqciCiAIQjSIIgenIgtrIgxBH0sNAAJAIAYgB1ENACAMQQNxIQ0CQCALIAprQXxLDQAgDEEccSEMA0AgBUIAIAQgBSAEVBt9QgGGIgVCACAEIAUgBFQbfUIBhiIFQgAgBCAFIARUG31CAYYiBUIAIAQgBSAEVBt9QgGGIQUgDEF8aiIMDQALIA1FDQELQQAgDWshDANAIAVCACAEIAUgBFQbfUIBhiEFIAxBAWoiDA0ACwsgBUIAIAQgBSAEVBt9IQQMBAsgDEHAAE8NAiACQRBqIAVCACAMELaBgIAAIAQgAikDGCIGWA0CIAIgAikDECAGIARCABCxgYCAACACKQMAIQQMAwsgACABoiIAIACjIQAMAwsACyAFIAwgBBC3gYCAACEECyADQoCAgICAgICAgH+DIQUCQCAEUA0AIAtBNCAEeadBP3NrIgwgCyAMIAtJGyIMa61CNIYgBXwgBCAMrYZ8vyEADAELIAW/IQALIAJBIGokgICAgAAgAAsMACAAIAEQuIGAgAALC5IqAgBBgIDAAAvgKRZzbGljZSBpbmRleCBzdGFydHMgYXQgwA0gYnV0IGVuZHMgYXQgwAAgaW5kZXggb3V0IG9mIGJvdW5kczogdGhlIGxlbiBpcyDAEiBidXQgdGhlIGluZGV4IGlzIMAAEnJhbmdlIHN0YXJ0IGluZGV4IMAiIG91dCBvZiByYW5nZSBmb3Igc2xpY2Ugb2YgbGVuZ3RoIMAAEHJhbmdlIGVuZCBpbmRleCDAIiBvdXQgb2YgcmFuZ2UgZm9yIHNsaWNlIG9mIGxlbmd0aCDAAEhjYW5ub3QgYWNjZXNzIGEgVGhyZWFkIExvY2FsIFN0b3JhZ2UgdmFsdWUgZHVyaW5nIG9yIGFmdGVyIGRlc3RydWN0aW9uOiDAAC9ydXN0L2RlcHMvaGFzaGJyb3duLTAuMTcuMS9zcmMvcmF3LnJzAHNoYXJlZC8uLi9zZGsvcnVzdC9zcmMvcmVyYW5rL2NvbnRleHQucnMAL3J1c3RjLzg4ZDllMTJhZTE3OGZhYjBmYjVjYzA1MGE5NGRhODU2ODVkNDQ5ZWEvbGlicmFyeS9jb3JlL3NyYy9zbGljZS9zb3J0L3NoYXJlZC9zbWFsbHNvcnQucnMAL1VzZXJzL2lrYWxlaW8vLnJ1c3R1cC90b29sY2hhaW5zL3N0YWJsZS1hYXJjaDY0LWFwcGxlLWRhcndpbi9saWIvcnVzdGxpYi9zcmMvcnVzdC9saWJyYXJ5L3N0ZC9zcmMvc3lzL3RocmVhZF9sb2NhbC9ub190aHJlYWRzLnJzAC9ydXN0Yy84OGQ5ZTEyYWUxNzhmYWIwZmI1Y2MwNTBhOTRkYTg1Njg1ZDQ0OWVhL2xpYnJhcnkvc3RkL3NyYy9zeXMvc3luYy9yd2xvY2svbm9fdGhyZWFkcy5ycwAvVXNlcnMvaWthbGVpby8ucnVzdHVwL3Rvb2xjaGFpbnMvc3RhYmxlLWFhcmNoNjQtYXBwbGUtZGFyd2luL2xpYi9ydXN0bGliL3NyYy9ydXN0L2xpYnJhcnkvY29yZS9zcmMvc2xpY2Uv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";

// shared/rerank.ts
var instance;
function kernel() {
  if (!instance) {
    const bytes = Uint8Array.from(atob(rerank_wasm_default), (c) => c.charCodeAt(0));
    instance = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
  }
  return instance;
}
function packGroup(answers) {
  return answers.flatMap((values) => [values.length, ...values]);
}
function rerank(scores, answers, references, version) {
  if (answers.length !== 3 || answers.some((x) => x.length < 80))
    return scores;
  const top = scores.map((_, i) => i).sort((a, b) => scores[b] - scores[a]).slice(0, 4);
  const query = packGroup(answers);
  const size = 1 + top.reduce((n, i) => n + references[i].length, 0) + query.length;
  const api = kernel();
  const offset = api.allocate(size);
  const input = new Uint32Array(api.memory.buffer, offset, size);
  input[0] = top.length;
  let pos = 1;
  for (const i of top) {
    input.set(references[i], pos);
    pos += references[i].length;
  }
  input.set(query, pos);
  const output = version === 2 ? api.adjust_v2() : api.adjust();
  if (!output)
    throw new Error("Invalid reference groups for shortlist ranking.");
  const delta = new Float64Array(api.memory.buffer, output, top.length);
  const ranking = scores.slice();
  top.forEach((i, j) => {
    ranking[i] += delta[j];
  });
  if (!ranking.every(Number.isFinite))
    throw new Error("Invalid shortlist ranking.");
  return ranking;
}

// shared/positional.ts
var POSITIONAL_WEIGHTS = [0.6, 0.15, 0.125, 0.125];
var CENTRES = Array.from({ length: 24 }, (_, i) => 1 + i * 354 / 23);
var LAGS = [1, 2, 3, 5, 8, 13, 21, 34];
var mean = (values) => values.reduce((sum, x) => sum + x, 0) / values.length;
var fraction = (length, test) => {
  let hits = 0;
  for (let i = 0;i < length; i++)
    if (test(i))
      hits++;
  return hits / length;
};
function positionKernel(x) {
  const n = x.length, out = Array(34 * 3).fill(0);
  x.forEach((value, position) => {
    const t = (position + 0.5) * 2 / n - 1, basis = [t, 0.5 * (3 * t * t - 1), 0.5 * (5 * t ** 3 - 3 * t)];
    const features = [
      ...CENTRES.map((centre) => Math.exp(-0.5 * ((value - centre) / 20) ** 2)),
      ...Array.from({ length: 10 }, (_, digit) => digit === value % 10 ? 1 : 0)
    ];
    features.forEach((weight, k) => basis.forEach((b, j) => {
      out[k * 3 + j] += weight * b / n;
    }));
  });
  return out;
}
function centredTransitions(symbols, bins) {
  const joint = Array(bins * bins).fill(0.5), total = symbols.length - 1 + 0.5 * bins * bins;
  for (let i = 1;i < symbols.length; i++)
    joint[symbols[i - 1] * bins + symbols[i]] += 1;
  for (let i = 0;i < joint.length; i++)
    joint[i] /= total;
  const rows = Array.from({ length: bins }, (_, a) => joint.slice(a * bins, a * bins + bins).reduce((s, v) => s + v, 0));
  const columns = Array.from({ length: bins }, (_, b) => rows.reduce((s, _, a) => s + joint[a * bins + b], 0));
  return joint.map((value, i) => value - rows[Math.floor(i / bins)] * columns[i % bins]);
}
function sequenceFeatures(x) {
  const n = x.length, m = mean(x), sd = Math.max(Math.sqrt(mean(x.map((v) => (v - m) ** 2))), 1);
  const s = x.map((v) => (v - m) / sd), out = [];
  for (const lag of LAGS) {
    const count = n - lag, d = Array.from({ length: count }, (_, i) => x[i + lag] - x[i]);
    out.push(mean(d.map((_, i) => s[i + lag] * s[i])), mean(d.map(Math.abs)) / 355, fraction(count, (i) => d[i] > 0), fraction(count, (i) => d[i] === 0), fraction(count, (i) => Math.abs(d[i]) <= 5), fraction(count, (i) => Math.abs(d[i]) <= 20));
  }
  out.push(...centredTransitions(x.map((v) => Math.min(7, Math.floor((v - 1) * 8 / 355))), 8));
  out.push(...centredTransitions(x.map((v) => v % 10), 10));
  const difference = Array.from({ length: n - 1 }, (_, i) => x[i + 1] - x[i]);
  const zStep = Array.from({ length: n - 1 }, (_, i) => Math.abs(s[i + 1] - s[i]));
  out.push(fraction(n - 2, (i) => Math.sign(difference[i + 1]) === Math.sign(difference[i])), fraction(n - 2, (i) => difference[i + 1] === difference[i]), fraction(n - 1, (i) => x[i] % 10 === x[i + 1] % 10), fraction(n - 1, (i) => zStep[i] > 1), fraction(n - 1, (i) => zStep[i] > 2));
  const buckets = x.map((v) => Math.min(15, Math.floor((v - 1) * 16 / 355)));
  for (const width of [4, 8, 16]) {
    let sum = 0;
    for (let i = 0;i + width <= n; i++)
      sum += new Set(buckets.slice(i, i + width)).size / width;
    out.push(sum / (n - width + 1));
  }
  return out;
}
function positionalFeatures(numbers) {
  return [hellingerFeature(countNumbers(numbers)), orderedBlockFeature(numbers), positionKernel(numbers), sequenceFeatures(numbers)];
}
function positionalDecision(numbers, head) {
  const parts = positionalFeatures(numbers);
  const x = parts.flatMap((block, j) => {
    const p = head.params[j], scaled = block.map((v, i) => (v - p.mean[i]) / p.scale[i]);
    const length = Math.max(Math.sqrt(scaled.reduce((sum, v) => sum + v * v, 0)), 0.000000000001);
    return scaled.map((v) => v / length * Math.sqrt(POSITIONAL_WEIGHTS[j]));
  });
  return head.weights.map((row, k) => row.reduce((sum, w, i) => sum + w * x[i], head.bias[k]));
}

// shared/shared-detector.ts
var dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
var mean2 = (a) => a.reduce((sum, x) => sum + x, 0) / a.length;
var norm = (a) => {
  const n = Math.max(Math.sqrt(dot(a, a)), 0.000000000001);
  return a.map((x) => x / n);
};
var z = (a) => {
  const m = mean2(a), s = Math.max(Math.sqrt(mean2(a.map((x) => (x - m) ** 2))), 0.000000000001);
  return a.map((x) => (x - m) / s);
};
var columnMean = (a) => a[0].map((_, i) => mean2(a.map((r) => r[i])));
var median = (a) => {
  const v = [...a].sort((x, y) => x - y), i = Math.floor(v.length / 2);
  return v.length % 2 ? v[i] : (v[i - 1] + v[i]) / 2;
};
var blocks = (n) => [hellingerFeature(countNumbers(n)), orderedBlockFeature(n)];
var transform = (b, p) => b.flatMap((v, j) => norm(v.map((x, i) => (x - p[j].mean[i]) / p[j].scale[i])).map((x) => x * Math.sqrt(j === 0 ? 0.75 : 0.25)));
var centered = (v, p) => v.map((x, i) => (x - p.feature_mean[i]) / p.feature_scale[i]);
var subtract = (v, b) => {
  const coefficients = b.map((row) => dot(v, row));
  return v.map((x, i) => x - b.reduce((sum, row, j) => sum + coefficients[j] * row[i], 0));
};
var referenceNorms = new WeakMap;
function nearest(x, references) {
  let norms = referenceNorms.get(references);
  if (!norms) {
    norms = references.map((r) => dot(r, r));
    referenceNorms.set(references, norms);
  }
  const xx = dot(x, x);
  return mean2(references.map((r, i) => Math.max(0, xx + norms[i] - 2 * dot(x, r))).sort((a, b) => a - b).slice(0, 7));
}
function baseline(b, bank) {
  const { hellinger: h, ordered_blocks: o } = bank;
  const hUnit = norm(subtract(centered(b[0], h), h.nuisance_basis));
  const marginal = h.centroids.map((row) => dot(hUnit, row));
  const oCentered = centered(b[1], o), raw = norm(oCentered), projected = norm(subtract(oCentered, o.nuisance_basis));
  const templates = o.centroids.map((_, i) => Math.max(...o.environment_centroids.map((rows) => dot(raw, rows[i]))));
  const nuisance = o.centroids.map((row) => dot(projected, row));
  const tz = z(templates), nz = z(nuisance), ordered = z(tz.map((v, i) => 0.5 * v + 0.5 * nz[i])), mz = z(marginal);
  return mz.map((v, i) => 0.5 * v + 0.5 * ordered[i]);
}
function supportsSharedDetector(bank, artifact) {
  return artifact.schema === "shared-detector-v2" && bank.built_at === artifact.bank_built_at && bank.models.length === artifact.model_ids.length && bank.models.every((m, i) => m.id === artifact.model_ids[i] && m.response_count === artifact.response_counts[i]);
}
function rankingTemperature(artifact) {
  const head = artifact.calibration;
  if (!artifact.rerank)
    return head?.tau;
  return artifact.rerank_version === 2 ? head?.transition_tau : head?.rerank_tau;
}
function calibrateRanking(ranking, artifact) {
  const head = artifact.calibration, binding = head?.binding;
  const tau = rankingTemperature(artifact);
  if (tau === undefined || !head || !binding || head.schema !== "shared-confidence-v2" || head.method !== "ranking-temperature" || !Number.isFinite(tau) || tau < 0.001 || tau > 1000 || binding.base_sha256 !== artifact.base_sha256 || binding.reference_sha256 !== artifact.source_reference_sha256 || binding.model_ids.length !== ranking.length || ranking.length !== artifact.model_ids.length || !ranking.every(Number.isFinite) || !binding.model_ids.every((id, i) => id === artifact.model_ids[i]))
    return null;
  const logits = ranking.map((score) => tau * score);
  const maximum = Math.max(...logits), weights = logits.map((value) => Math.exp(value - maximum)), sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((value) => value / sum);
}
function rankSharedNumbers(numbers, artifact) {
  const scores = baseRanking(numbers, artifact.ranker);
  return artifact.rerank ? rerank(scores, numbers, artifact.rerank, artifact.rerank_version ?? 1) : scores;
}
function baseRanking(numbers, a) {
  const full = numbers.map(blocks);
  const ax = full.map((b) => transform(b, a.full_params));
  const lda = numbers.map((n) => {
    const x = transform(blocks(n.slice(0, 128)), a.head_params);
    return z(a.lda_weights.map((row, i) => dot(row, x) + a.lda_bias[i]));
  });
  const l = z(columnMean(lda)), near = z(a.references.map((ref) => median(ax.map((x) => -nearest(x, ref)))));
  const base = z(columnMean(full.map((b) => baseline(b, a.bank))));
  const frequency = z(l.map((x, i) => 0.5 * x + 0.25 * near[i] + 0.25 * base[i]));
  const positional = z(columnMean(numbers.map((n) => z(positionalDecision(n, a.positional)))));
  const ranking = frequency.map((x, i) => a.blend.frequency * x + a.blend.positional * positional[i]);
  if (!ranking.every(Number.isFinite))
    throw new Error("排名计算产生无效数值，请刷新后重试");
  return ranking;
}
var SEQUENCE_LIMITS = { autocorrelation: -0.23, small_step_share: 0.05, nearby_pair_share: 0.07, rerank_nearby_share: 0.08 };
function nearbyPairShare(numbers) {
  let close = 0, pairs = 0;
  for (let lag = 1;lag <= 3; lag++) {
    for (let i = lag;i < numbers.length; i++) {
      if (Math.abs(numbers[i] - numbers[i - lag]) <= 20)
        close++;
      pairs++;
    }
  }
  return close / pairs;
}
function sequenceShape(numbers, hasRerank) {
  const shapes = numbers.map((n) => {
    const m = mean2(n), variance = mean2(n.map((x) => (x - m) ** 2)), steps = n.slice(1).map((x, i) => x - n[i]);
    return {
      autocorrelation: variance ? mean2(steps.map((_, i) => (n[i + 1] - m) * (n[i] - m))) / variance : 1,
      small_step_share: mean2(steps.map((d) => Math.abs(d) <= 20 ? 1 : 0))
    };
  });
  const autocorrelation = median(shapes.map((s) => s.autocorrelation)), small_step_share = median(shapes.map((s) => s.small_step_share));
  return {
    autocorrelation,
    small_step_share,
    model_like: autocorrelation <= SEQUENCE_LIMITS.autocorrelation || small_step_share <= SEQUENCE_LIMITS.small_step_share || median(numbers.map(nearbyPairShare)) <= (hasRerank ? SEQUENCE_LIMITS.rerank_nearby_share : SEQUENCE_LIMITS.nearby_pair_share)
  };
}
function analyzeSharedOutputs(outputs, bank, artifact, options = {}) {
  if (!supportsSharedDetector(bank, artifact))
    throw new Error("The reference bank does not match the detector. Run fpd retrain --data-dir DIR for this bank.");
  const parsed = outputs.map((o) => parseNumbers(o.text));
  const diagnostics = outputs.map((o, index) => {
    const minimum = Math.max(80, Math.ceil((o.expected_count || 0) * 0.55));
    const raw = Array.from(o.text.matchAll(/-?\d+/g), (m) => Number(m[0]));
    return {
      index,
      parsed_numbers: parsed[index].length,
      minimum_numbers: minimum,
      accepted: parsed[index].length >= minimum,
      raw_out_of_range_count: raw.filter((n) => n < 1 || n > 355).length
    };
  });
  const used = diagnostics.filter((d) => d.accepted).length;
  const scored = parsed.map((numbers, i) => requestedNumbers(numbers, outputs[i].expected_count));
  const accepted = scored.filter((_, i) => diagnostics[i].accepted);
  const sequence = used ? sequenceShape(accepted, !!artifact.rerank) : null;
  const common = {
    probability: null,
    probability_status: "unavailable",
    used_outputs: used,
    diagnostics,
    sequence,
    method: "shared-detector-v2",
    model_version: { base_sha256: artifact.base_sha256 }
  };
  const notModel = {
    ...common,
    prediction: "",
    prediction_name: "不像语言模型回答",
    family_prediction_name: "",
    results: [],
    decision: "not_model",
    evidence: {
      insufficient: true,
      label: "不像语言模型回答",
      reason: "相邻数字的变化方式与参考库中的语言模型回答不同，常见于程序生成、排序或打乱顺序的数字。未生成排名。",
      threshold: null,
      method: "sequence-shape"
    }
  };
  if (options.allowPartial && used > 0 && used < 3 && outputs.length <= 3) {
    if (!sequence.model_like)
      return notModel;
    const ranking = rankSharedNumbers(accepted, artifact);
    const order = artifact.model_ids.map((_, i) => i).sort((i, j) => ranking[j] - ranking[i]);
    const results = order.map((i) => ({
      model: artifact.model_ids[i],
      display_name: bank.models[i].display_name,
      family: bank.models[i].family,
      family_name: bank.models[i].family_name,
      score: ranking[i],
      probability: null
    }));
    const first = order[0];
    return {
      ...common,
      method: "shared-ranker-partial-v1",
      decision: "partial",
      prediction: results[0].model,
      prediction_name: results[0].display_name,
      family_prediction: bank.models[first].family,
      family_prediction_name: bank.models[first].family_name,
      results,
      ranking_score: ranking[first],
      calibration: null,
      evidence: {
        insufficient: true,
        label: "部分样本排名",
        reason: `使用 ${used}/3 条有效回答生成排名。补齐三条有效回答后才能计算置信度。`,
        threshold: null,
        method: "partial-sample-ranking"
      }
    };
  }
  if (outputs.length !== 3 || used !== 3)
    return {
      ...common,
      prediction: "",
      prediction_name: "暂不可评分",
      family_prediction_name: "",
      results: [],
      decision: "unscorable",
      evidence: {
        insufficient: true,
        label: "需要三条完整回答",
        reason: `当前有 ${used}/${outputs.length} 条有效回答。请补齐原来的三条回答后重新检测。`,
        threshold: null,
        method: "complete-three-answers"
      }
    };
  if (!sequence.model_like)
    return notModel;
  const ranking = rankSharedNumbers(scored, artifact);
  const probabilities = calibrateRanking(ranking, artifact);
  const order = artifact.model_ids.map((_, i) => i).sort((i, j) => ranking[j] - ranking[i]);
  const results = order.map((i) => ({
    model: artifact.model_ids[i],
    display_name: bank.models[i].display_name,
    family: bank.models[i].family,
    family_name: bank.models[i].family_name,
    score: ranking[i],
    probability: probabilities?.[i] ?? null
  }));
  const first = order[0];
  return {
    ...common,
    prediction: results[0].model,
    prediction_name: results[0].display_name,
    family_prediction: bank.models[first].family,
    family_prediction_name: bank.models[first].family_name,
    results,
    ranking_score: ranking[first],
    probability: results[0].probability,
    probability_status: probabilities ? "reference_calibrated" : "unavailable",
    probability_scope: probabilities ? "reference-closed-set" : null,
    calibration: probabilities ? {
      method: artifact.calibration.method,
      run: artifact.calibration.calibration_run,
      tau: rankingTemperature(artifact),
      sha256: artifact.calibration_sha256 ?? null
    } : null,
    evidence: {
      insufficient: true,
      label: probabilities ? "库内校准排名" : "未校准排名",
      reason: probabilities ? "置信度是参考库内的闭集相对概率，不包含库外模型。" : "校准参数与当前检测器不匹配，置信度不可用。候选顺序由排名分数决定。",
      threshold: null,
      method: probabilities ? "reference-calibrated-ranking" : "uncalibrated-ranking"
    }
  };
}
// shared/detector-codec.ts
function decodeDetector(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const headerLength = view.getUint32(0, true), start = Math.ceil((4 + headerLength) / 4) * 4;
  const count = (data.length - start) / 4;
  const raw = new Uint8Array(count * 4);
  for (let i = 0;i < count; i++)
    for (let b = 0;b < 4; b++)
      raw[i * 4 + b] = data[start + b * count + i];
  const little = new DataView(raw.buffer), floats = new Float32Array(count);
  for (let i = 0;i < count; i++)
    floats[i] = little.getFloat32(i * 4, true);
  return JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + headerLength)), (_, value) => value && typeof value === "object" && ("$f32" in value) ? Array.from(floats.subarray(value.$f32, value.$f32 + value.n)) : value);
}
// shared/sample-distribution.ts
var ANOMALOUS_MINIMUM = 200;
function anomalousSamples(texts) {
  return texts.flatMap((text, index) => {
    const numbers = parseNumbers(text);
    return numbers.length && Math.min(...numbers) >= ANOMALOUS_MINIMUM ? [index] : [];
  });
}
// shared/palette.ts
var PALETTE_SIZE = 12;
var PALETTE_INKS = 6;
var PALETTE_COORDINATES = 3 * PALETTE_INKS + 6;
var CELLS = PALETTE_SIZE ** 2;
var DEEP_CELLS = 23;
var LIGHT_CELLS = 21;
var dot2 = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
function paletteFeatures(numbers, blocks) {
  return positionalFeatures(numbers).flatMap((block, j) => {
    const { mean, scale, weight } = blocks[j];
    const scaled = block.map((value, i) => (value - mean[i]) / scale[i]);
    const length = Math.max(Math.sqrt(dot2(scaled, scaled)), 0.000000000001);
    return scaled.map((value) => value / length * Math.sqrt(weight));
  });
}
function paletteCoordinates(answers, palette) {
  const rows = answers.map((numbers) => paletteFeatures(numbers, palette.blocks));
  const centred = palette.center.map((value, i) => rows.reduce((sum, row) => sum + row[i], 0) / rows.length - value);
  return palette.projection.map((row, k) => (dot2(row, centred) - palette.offset[k]) * palette.gain[k]);
}
function oklchToLinearRgb(l, c, h) {
  const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180);
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short
  ];
}
var inGamut = (rgb) => rgb.every((value) => value >= -0.0001 && value <= 1 + 0.0001);
function hex(l, c, h) {
  if (!inGamut(oklchToLinearRgb(l, c, h))) {
    let low = 0, high = c;
    for (let step = 0;step < 16; step++) {
      const middle = (low + high) / 2;
      if (inGamut(oklchToLinearRgb(l, middle, h)))
        low = middle;
      else
        high = middle;
    }
    c = low;
  }
  return "#" + oklchToLinearRgb(l, c, h).map((value) => {
    const linear = Math.min(1, Math.max(0, value));
    const encoded = linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055;
    return Math.round(encoded * 255).toString(16).padStart(2, "0");
  }).join("");
}
var wrap = (h) => (h % 360 + 360) % 360;
function towards(h, target, amount) {
  const difference = wrap(target - h + 180) - 180;
  return h + Math.sign(difference) * Math.min(Math.abs(difference), amount);
}
var warmth = (h) => Math.exp(-(((wrap(h - 75 + 180) - 180) / 50) ** 2));
function inkHue(x, y) {
  const t = wrap(Math.atan2(y, x) * 180 / Math.PI) / 360 * 320;
  return t < 100 ? t : t + 40;
}
function tone(h, c, level) {
  if (level === 0)
    return hex(0.4, Math.min(c, 0.13), h > 15 && h < 100 ? wrap(h - 35) : towards(h, 265, 15));
  if (level === 1)
    return hex(0.68 + 0.1 * warmth(h), c, h);
  return hex(0.89, c * 0.45, towards(h, 90, 10));
}
function paletteCells(coordinates, palette) {
  const inks = Array.from({ length: PALETTE_INKS }, (_, k) => {
    const [x, y, w] = coordinates.slice(3 * k, 3 * k + 3);
    return {
      hue: inkHue(x, y),
      chroma: 0.05 + 0.17 * Math.tanh(Math.hypot(x, y)),
      weight: 1.4 * (0.9 * Math.tanh(w / 1.2) + 0.6 - 1.2 * k / (PALETTE_INKS - 1))
    };
  });
  const pattern = Array.from({ length: CELLS }, (_, cell) => palette.tone_basis.reduce((sum, field, j) => sum + coordinates[3 * PALETTE_INKS + j] * field[cell], 0));
  const spread = Math.max(Math.sqrt(pattern.reduce((sum, value) => sum + value * value, 0) / CELLS), 0.000000001);
  const levels = new Array(CELLS);
  Array.from({ length: CELLS }, (_, cell) => cell).sort((a, b) => 0.6 * pattern[a] / spread + 0.8 * palette.tone_field[a] - (0.6 * pattern[b] / spread + 0.8 * palette.tone_field[b])).forEach((cell, rank) => {
    levels[cell] = rank < DEEP_CELLS ? 0 : rank < CELLS - LIGHT_CELLS ? 1 : 2;
  });
  return levels.map((level, cell) => {
    let best = 0;
    for (let k = 1;k < PALETTE_INKS; k++) {
      if (inks[k].weight + palette.ink_fields[k][cell] > inks[best].weight + palette.ink_fields[best][cell])
        best = k;
    }
    return tone(inks[best].hue, inks[best].chroma, level);
  });
}
// shared/tokenizer-bank.ts
function assertTokenizerBank(value) {
  const bank = value;
  if (bank?.schema !== "tokenizer-bank-v1")
    throw new Error("The tokenizer bank schema must be tokenizer-bank-v1.");
  if (!Array.isArray(bank.probes) || !bank.probes.length || !Array.isArray(bank.classes) || bank.classes.length < 2) {
    throw new Error("The tokenizer bank needs a nonempty probes array and a classes array with two or more classes.");
  }
  if (typeof bank.wrapper?.prefix !== "string" || typeof bank.wrapper?.suffix !== "string") {
    throw new Error("The tokenizer bank needs wrapper.prefix and wrapper.suffix strings.");
  }
  const ids = new Set;
  for (const item of bank.classes) {
    if (ids.has(item.id))
      throw new Error(`Tokenizer class ${item.id} occurs more than one time in the tokenizer bank.`);
    ids.add(item.id);
    if (item.counts.length !== bank.probes.length || !item.counts.every(Number.isSafeInteger)) {
      throw new Error(`Tokenizer class ${item.id} needs one integer count for each probe text.`);
    }
  }
  if (!Array.isArray(bank.api_models))
    throw new Error("The tokenizer bank needs an api_models array.");
  for (const model of bank.api_models) {
    if (model.class !== null && !ids.has(model.class))
      throw new Error(`API model pattern ${model.pattern} points to class ${model.class}, which is not in the tokenizer bank.`);
  }
  const patterns = [...bank.api_models.map((model) => model.pattern), ...bank.classes.flatMap((item) => Array.isArray(item.aliases) ? item.aliases : [null])];
  for (const pattern of patterns) {
    if (typeof pattern !== "string")
      throw new Error("Each tokenizer class needs an aliases array.");
    try {
      new RegExp(pattern, "i");
    } catch (error) {
      throw new Error(`Pattern ${pattern} in the tokenizer bank is not a valid regular expression: ${error.message}`);
    }
  }
}
var wrapProbe = (bank, text) => bank.wrapper.prefix + text + bank.wrapper.suffix;

// shared/tokenizer-posterior.ts
var TOKENIZER_MODEL = {
  prior: { known: 0.8, relative: 0.1, alien: 0.1 },
  knownRates: [[0.02, 0.4], [0.06, 0.4], [0.15, 0.2]],
  relativeRates: [[0.2, 0.3], [0.4, 0.4], [0.7, 0.3]],
  narrow: 0.02,
  wide: 0.85,
  floor: 0.000001,
  offsetWindow: 3,
  alienSpread: 0.15,
  minimumProbes: 4,
  maximumProbes: 20,
  stopAt: 0.99,
  minimumGain: 0.0001,
  planned: 24
};
var logSumExp = (values) => {
  const top = Math.max(...values);
  return top === -Infinity ? top : top + Math.log(values.reduce((sum, value) => sum + Math.exp(value - top), 0));
};
var logGeometric = (distance, p) => Math.log((1 - p) / (1 + p)) + Math.abs(distance) * Math.log(p);
var logResidual = (distance, rate) => logSumExp([
  Math.log(1 - rate) + logGeometric(distance, TOKENIZER_MODEL.narrow),
  Math.log(rate) + logGeometric(distance, TOKENIZER_MODEL.wide),
  Math.log(TOKENIZER_MODEL.floor)
]);
var nearest2 = (delta, allowed) => allowed.reduce((best, value) => Math.abs(delta - value) < Math.abs(best) ? delta - value : best, Infinity);
var prepared = new WeakMap;
function prepare(bank) {
  let cached = prepared.get(bank);
  if (!cached) {
    const index = new Map(bank.probes.map((probe, j) => [probe.id, j]));
    const values = bank.classes.map((item) => item.counts.map((value, j) => item.alternatives?.[j] ?? [value]));
    const alienScale = bank.probes.map((_, j) => {
      const sorted = bank.classes.map((item) => item.counts[j]).sort((a, b) => a - b);
      return Math.exp(-1 / Math.max(1.5, TOKENIZER_MODEL.alienSpread * sorted[Math.floor(sorted.length / 2)]));
    });
    cached = { index, values, alienScale };
    prepared.set(bank, cached);
  }
  return cached;
}
function data(bank, observations) {
  const { index } = prepare(bank);
  return observations.map((observation) => {
    if (observation.probe === null)
      return { j: -1, tokens: observation.tokens };
    const j = index.get(observation.probe);
    if (j === undefined)
      throw new Error(`Probe text ${observation.probe} is not in the tokenizer bank.`);
    return { j, tokens: observation.tokens };
  });
}
var offsets = (baseline) => Array.from({ length: 2 * TOKENIZER_MODEL.offsetWindow + 1 }, (_, i) => baseline - TOKENIZER_MODEL.offsetWindow + i);
var allowedOf = (prepared, c, j) => j === -1 ? [0] : prepared.values[c][j];
var BASELINE_RATE = TOKENIZER_MODEL.knownRates[0][0];
function classEvidence(prepared, rows, c, grid, baseline) {
  const terms = [];
  let best = { log: -Infinity, offset: baseline };
  const prior = -Math.log(2 * TOKENIZER_MODEL.offsetWindow + 1);
  for (const offset of offsets(baseline)) {
    const residuals = rows.map((row) => nearest2(row.tokens - offset, allowedOf(prepared, c, row.j)));
    for (const [rate, weight] of grid) {
      const log = residuals.reduce((sum, value, i) => sum + logResidual(value, rows[i].j === -1 ? BASELINE_RATE : rate), 0);
      terms.push(prior + Math.log(weight) + log);
      if (log > best.log)
        best = { log, offset };
    }
  }
  return { log: logSumExp(terms), offset: best.offset };
}
function alienEvidence(prepared, rows, size, baseline) {
  const prior = -Math.log(2 * TOKENIZER_MODEL.offsetWindow + 1);
  return logSumExp(offsets(baseline).map((offset) => prior + rows.reduce((sum, row) => {
    if (row.j === -1)
      return sum + logResidual(row.tokens - offset, BASELINE_RATE);
    const density = prepared.values.reduce((total, _, c) => total + Math.exp(logGeometric(nearest2(row.tokens - offset, prepared.values[c][row.j]), prepared.alienScale[row.j])), 0) / size;
    return sum + Math.log(density + TOKENIZER_MODEL.floor);
  }, 0)));
}
function tokenizerPosterior(bank, observations) {
  const rows = data(bank, observations);
  const first = rows.find((row) => row.j === -1);
  if (!first)
    return null;
  const state = prepare(bank), size = bank.classes.length, prior = TOKENIZER_MODEL.prior;
  const known = bank.classes.map((_, c) => classEvidence(state, rows, c, TOKENIZER_MODEL.knownRates, first.tokens));
  const relative = bank.classes.map((_, c) => classEvidence(state, rows, c, TOKENIZER_MODEL.relativeRates, first.tokens));
  const logs = {
    known: known.map((item) => Math.log(prior.known / size) + item.log),
    relative: relative.map((item) => Math.log(prior.relative / size) + item.log),
    alien: Math.log(prior.alien) + alienEvidence(state, rows, size, first.tokens)
  };
  const evidence = logSumExp([...logs.known, ...logs.relative, logs.alien]);
  const probes = rows.filter((row) => row.j !== -1);
  const classes = bank.classes.map((item, c) => ({
    id: item.id,
    exact: Math.exp(logs.known[c] - evidence),
    related: Math.exp(logs.relative[c] - evidence),
    matched: probes.filter((row) => nearest2(row.tokens - known[c].offset, state.values[c][row.j]) === 0).length,
    compared: probes.length,
    overhead: known[c].offset
  })).sort((a, b) => b.exact + b.related - a.exact - a.related);
  const labs = new Map;
  for (const [c, item] of bank.classes.entries()) {
    const lab = labs.get(item.lab) ?? { lab: item.lab, lab_name: item.lab_name, total: 0 };
    lab.total += Math.exp(logs.known[c] - evidence) + Math.exp(logs.relative[c] - evidence);
    labs.set(item.lab, lab);
  }
  const alien = Math.exp(logs.alien - evidence);
  return {
    classes,
    alien,
    answered: probes.length,
    unknown: alien + classes.reduce((sum, score) => sum + score.related, 0),
    labs: [...labs.values()].sort((a, b) => b.total - a.total)
  };
}
var PLAN_RATE = { known: 0.06, relative: 0.4 };
var PLAN_WINDOW = 24;
var densityTables = new Map;
function densityOf(distance, rate) {
  let table = densityTables.get(rate);
  if (!table) {
    table = Float64Array.from({ length: 2048 }, (_, d) => Math.exp(logResidual(d, rate)));
    densityTables.set(rate, table);
  }
  return table[Math.min(Math.abs(distance), 2047)];
}
var plans = new WeakMap;
function rootsOf(bank, state, atom, j) {
  let tables = plans.get(bank);
  if (!tables) {
    tables = bank.probes.map((_, p) => {
      const values = state.values.map((item) => item[p][0]);
      const low = Math.min(...values) - PLAN_WINDOW;
      return { low, size: Math.max(...values) + PLAN_WINDOW - low + 1, roots: new Map };
    });
    plans.set(bank, tables);
  }
  const plan = tables[j], key = `${atom.kind}:${atom.c}`;
  let roots = plan.roots.get(key);
  if (!roots) {
    const raw = Float64Array.from({ length: plan.size }, (_, i) => {
      const y = plan.low + i;
      if (atom.kind !== "alien")
        return densityOf(y - state.values[atom.c][j][0], PLAN_RATE[atom.kind]);
      return state.values.reduce((sum, item) => sum + Math.exp(logGeometric(y - item[j][0], state.alienScale[j])), 0);
    });
    const norm = raw.reduce((sum, value) => sum + value, 0);
    roots = raw.map((value) => Math.sqrt(value / norm));
    plan.roots.set(key, roots);
  }
  return roots;
}
var dot3 = (a, b) => {
  let sum = 0;
  for (let i = 0;i < a.length; i++)
    sum += a[i] * b[i];
  return sum;
};
var initialPlans = new WeakMap;
function nextProbes(bank, posterior, asked, count) {
  const initial = !posterior && asked.size === 0 ? initialPlans.get(bank)?.get(count) : undefined;
  if (initial)
    return [...initial];
  const state = prepare(bank);
  const position = new Map(bank.classes.map((item, c) => [item.id, c]));
  const scores = posterior?.classes.slice(0, TOKENIZER_MODEL.planned) ?? bank.classes.map((item) => ({ id: item.id, exact: 1, related: 0 }));
  const atoms = [];
  for (const score of scores) {
    const c = position.get(score.id);
    atoms.push({ group: score.id, weight: score.exact, kind: "known", c });
    if (score.related > 0)
      atoms.push({ group: "unknown", weight: score.related, kind: "relative", c });
  }
  if (posterior && posterior.alien > 0)
    atoms.push({ group: "unknown", weight: posterior.alien, kind: "alien", c: -1 });
  const total = atoms.reduce((sum, atom) => sum + atom.weight, 0) || 1;
  const pairs = [];
  for (let a = 0;a < atoms.length; a++) {
    for (let b = a + 1;b < atoms.length; b++) {
      if (atoms[a].group !== atoms[b].group)
        pairs.push({ a, b, weight: Math.sqrt(atoms[a].weight * atoms[b].weight) / total });
    }
  }
  const candidates = bank.probes.map((probe, j) => ({ id: probe.id, j })).filter((candidate) => !asked.has(candidate.id));
  const coefficients = new Map(candidates.map(({ id, j }) => {
    const roots = atoms.map((atom) => rootsOf(bank, state, atom, j));
    return [id, pairs.map(({ a, b }) => dot3(roots[a], roots[b]))];
  }));
  const remaining = pairs.map(() => 1);
  const chosen = [];
  while (chosen.length < count) {
    let best;
    for (const { id } of candidates) {
      if (chosen.includes(id))
        continue;
      const bc = coefficients.get(id);
      const gain = pairs.reduce((sum, pair, t) => sum + pair.weight * remaining[t] * (1 - bc[t]), 0);
      if (!best || gain > best.gain)
        best = { id, gain };
    }
    if (!best || best.gain < TOKENIZER_MODEL.minimumGain)
      break;
    chosen.push(best.id);
    const bc = coefficients.get(best.id);
    bc.forEach((value, t) => {
      remaining[t] *= value;
    });
  }
  if (!posterior && asked.size === 0) {
    const cache = initialPlans.get(bank) ?? new Map;
    cache.set(count, [...chosen]);
    initialPlans.set(bank, cache);
  }
  return chosen;
}
var normalizeModel = (model) => model.trim().toLowerCase().replace(/^.*\//, "").replace(/:.*$/, "");
function expectedClasses(bank, model) {
  const id = normalizeModel(model);
  if (!id)
    return null;
  const vendor = bank.api_models.find((entry) => new RegExp(entry.pattern, "i").test(id));
  if (vendor)
    return { expected: vendor.class ? [vendor.class] : [], vendor: vendor.vendor, firstParty: true };
  const classes = bank.classes.filter((item) => item.aliases.some((alias) => new RegExp(alias, "i").test(id)));
  return classes.length ? { expected: classes.map((item) => item.id), vendor: classes[0].lab_name, firstParty: false } : null;
}
var classPosterior = (posterior, classes, relatives) => posterior.classes.filter((score) => classes.includes(score.id)).reduce((sum, score) => sum + score.exact + (relatives ? score.related : 0), 0);
function tokenizerVerdict(bank, posterior, model = "") {
  const byExact = posterior.classes.reduce((best, score) => score.exact > best.exact ? score : best);
  const byRelated = posterior.classes.reduce((best, score) => score.related > best.related ? score : best);
  const [kind, top, confidence] = byExact.exact >= posterior.unknown ? ["exact", byExact, byExact.exact] : byRelated.related >= posterior.alien ? ["related", byRelated, byRelated.related] : ["unknown", posterior.classes[0], posterior.unknown];
  const expected = model ? expectedClasses(bank, model) : null;
  let claim = null;
  if (expected) {
    const probability = expected.expected.length ? classPosterior(posterior, expected.expected, !expected.firstParty) : posterior.unknown;
    claim = { ...expected, probability, status: probability >= 0.9 ? "consistent" : probability <= 0.1 ? "inconsistent" : "uncertain" };
  }
  return { kind, top, confidence, claim };
}
function probingDone(posterior, maximum = TOKENIZER_MODEL.maximumProbes) {
  if (posterior.answered >= maximum)
    return true;
  if (posterior.answered < TOKENIZER_MODEL.minimumProbes)
    return false;
  const top = posterior.classes[0];
  return Math.max(top.exact, posterior.unknown) >= TOKENIZER_MODEL.stopAt;
}

// shared/tokenizer-usage.ts
var coded = (message, code, extra) => Object.assign(new Error(message), { code }, extra);
var object2 = (value) => value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
var count = (value) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
var text = (value) => typeof value === "string" ? value : "";
function inputTokens(usage, format) {
  const value = object2(usage);
  if (format === "openai")
    return count(value.prompt_tokens);
  if (format === "gemini")
    return count(value.promptTokenCount);
  const base = count(value.input_tokens);
  if (format === "responses" || base === undefined)
    return base;
  return base + (count(value.cache_creation_input_tokens) ?? 0) + (count(value.cache_read_input_tokens) ?? 0);
}
function parse(payload) {
  try {
    return object2(JSON.parse(payload));
  } catch {
    throw coded("The API response is not valid JSON.", "bad_stream_json");
  }
}
function httpError(status, body) {
  const trimmed = body.trim();
  let data = {};
  if (trimmed.startsWith("{")) {
    try {
      data = object2(JSON.parse(trimmed));
    } catch {
      data = {};
    }
  }
  const error = object2(data.error);
  const detail = text(error.message) || text(data.message) || trimmed.slice(0, 300);
  return coded(`HTTP ${status}${detail ? `: ${detail}` : ""}`, error.code === "upstream_not_api" ? "upstream_not_api" : "http", { httpStatus: status });
}
async function readUsage(response, format) {
  if (!response.ok)
    throw httpError(response.status, await response.text());
  const usage = {};
  let responseModel, terminal = false;
  const merge = (value) => {
    for (const [key, field] of Object.entries(object2(value)))
      if (count(field) !== undefined)
        usage[key] = field;
  };
  const accept = (data) => {
    if (data.error || data.type === "error")
      throw coded(text(object2(data.error).message) || text(data.message) || "The API stream sent an error event.", "upstream_stream_error");
    const response = object2(data.response), message = object2(data.message);
    if (format === "gemini") {
      responseModel = text(data.modelVersion) || responseModel;
      merge(data.usageMetadata);
      terminal ||= Boolean(geminiContent(data).finish);
      return;
    }
    if (format === "responses" && (data.type === "response.failed" || response.status === "failed")) {
      throw coded(text(object2(response.error).message) || "The API reported a failed response.", "upstream_stream_error");
    }
    responseModel = text(data.model) || text(response.model) || text(message.model) || responseModel;
    if (format === "anthropic") {
      merge(message.usage);
      if (data.type !== "message_start")
        merge(data.usage);
    } else if (format === "responses")
      merge(data.usage ?? response.usage);
    else if (data.usage)
      merge(data.usage);
    terminal ||= data.type === "message_stop" || data.type === "response.completed" || data.type === "response.incomplete";
  };
  if (!response.headers.get("content-type")?.includes("text/event-stream"))
    accept(parse(await response.text()));
  else {
    if (!response.body)
      throw coded("The API stream has no body.", "no_stream_body");
    const reader = response.body.getReader(), decoder = new TextDecoder;
    let buffer = "";
    const frame = (value) => {
      const payload = value.split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5).replace(/^ /, "")).join(`
`);
      if (payload.trim() === "[DONE]")
        terminal = true;
      else if (payload)
        accept(parse(payload));
    };
    const settled = () => terminal && inputTokens(usage, format) !== undefined;
    try {
      while (!settled()) {
        const { done, value } = await reader.read();
        buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
        let match;
        while (!settled() && (match = /\r?\n\r?\n/.exec(buffer))) {
          frame(buffer.slice(0, match.index));
          buffer = buffer.slice(match.index + match[0].length);
        }
        if (done) {
          if (!settled() && buffer.trim())
            frame(buffer);
          break;
        }
      }
    } finally {
      reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  }
  const tokens = inputTokens(usage, format);
  if (tokens === undefined)
    throw coded("The API response has no input token count in usage. The tokenizer probe needs this count.", "no_usage");
  return { inputTokens: tokens, responseModel };
}

// shared/tokenizer-probe.ts
var PROBE_OUTPUT_TOKENS = 16;
var PROBE_TIMEOUT_MS = 90000;
var coded2 = (message, code, extra) => Object.assign(new Error(message), { code }, extra);
function tokenizerReport(run, bank, meta) {
  return {
    schema: "fpd-tokenizer-v1",
    created_at: new Date(meta.createdAt).toISOString(),
    model: meta.model || undefined,
    bank: { generated_at: bank.generated_at, classes: bank.classes.length, probes: bank.probes.length, archive_manifest_sha256: bank.source.archive_manifest_sha256 },
    cancelled: run.error?.code === "aborted",
    error: run.error ? { code: run.error.code, message: run.error.message, http_status: run.error.httpStatus } : undefined,
    baseline_drift: run.baselineDrift,
    steps: run.steps,
    observations: run.observations,
    verdict: run.verdict,
    unknown: run.posterior?.unknown,
    labs: run.posterior?.labs.slice(0, 5),
    classes: run.posterior?.classes.slice(0, 10)
  };
}
function probeBody(config, bank, text) {
  const body = completionBody({ ...config, effort: config.format === "anthropic" ? "" : config.effort }, wrapProbe(bank, text));
  if (config.format === "anthropic")
    body.max_tokens = PROBE_OUTPUT_TOKENS;
  else
    delete body[config.format === "responses" ? "max_output_tokens" : "max_tokens"];
  if (config.format === "openai" && body.stream)
    body.stream_options = { include_usage: true };
  return body;
}
function failure(error, signal, timeout, timeoutMs, key) {
  if (signal?.aborted)
    return coded2("The probe request was stopped.", "aborted");
  if (timeout.aborted)
    return coded2(`The API did not answer within ${timeoutMs / 1000} seconds.`, "timeout");
  if (error instanceof TypeError)
    return coded2("Cannot connect to the API. Check the base URL and the network.", "network");
  const known = error instanceof Error ? error : coded2(String(error), "network");
  if (key)
    known.message = known.message.replaceAll(key, "[REDACTED]");
  return known;
}
async function probeTokenizer(config, bank, options) {
  const concurrency = Math.max(1, options.concurrency ?? 4);
  const maximum = options.maximumProbes ?? TOKENIZER_MODEL.maximumProbes;
  const run = { steps: [], observations: [], posterior: null, verdict: null, baselineDrift: false };
  const texts = new Map(bank.probes.map((probe) => [probe.id, probe.text]));
  const asked = new Set;
  const emit = () => options.onUpdate?.({ ...run, steps: run.steps.map((step) => ({ ...step })), observations: [...run.observations] });
  async function ask(probe) {
    const text = probe === null ? "" : texts.get(probe);
    if (text === undefined)
      throw new Error(`Probe text ${probe} is not in the tokenizer bank.`);
    const step = { probe, state: "requesting" };
    run.steps.push(step);
    if (probe !== null)
      asked.add(probe);
    emit();
    const timeoutMs = options.timeoutMs ?? PROBE_TIMEOUT_MS;
    const timeout = AbortSignal.timeout(timeoutMs);
    const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
    try {
      const body = probeBody(config, bank, text);
      const usage = await readUsage(await options.transport(options.url, config, body, signal), config.format);
      Object.assign(step, { state: "done", tokens: usage.inputTokens, responseModel: usage.responseModel });
      run.observations.push({ probe, tokens: usage.inputTokens, responseModel: usage.responseModel });
      run.posterior = tokenizerPosterior(bank, run.observations);
    } catch (error) {
      const reason = failure(error, options.signal, timeout, timeoutMs, config.apiKey);
      Object.assign(step, { state: "failed", error: reason.message, errorCode: reason.code, httpStatus: reason.httpStatus });
      run.error ??= reason;
    }
    emit();
  }
  const batch = async (probes) => {
    await Promise.all(probes.map(ask));
    return !run.error;
  };
  if (await batch([null, ...nextProbes(bank, null, asked, Math.min(concurrency - 1, maximum))])) {
    while (run.posterior && !probingDone(run.posterior, maximum)) {
      const next = nextProbes(bank, run.posterior, asked, Math.min(concurrency, maximum - run.posterior.answered));
      if (!next.length || !await batch(next))
        break;
    }
    if (!run.error && await batch([null])) {
      const baselines = run.observations.filter((observation) => observation.probe === null).map((observation) => observation.tokens);
      run.baselineDrift = new Set(baselines).size > 1;
    }
  }
  if (run.posterior && run.posterior.answered > 0)
    run.verdict = tokenizerVerdict(bank, run.posterior, config.model);
  emit();
  return run;
}
// shared/detection.ts
var directTransport = (url, config, body, signal) => {
  const headers = completionHeaders(config, config.apiKey, config.format === "gemini" ? config.stream ?? true : Boolean(body.stream));
  if (config.format === "responses" && url === "https://openrouter.ai/api/v1/responses") {
    headers["X-OpenRouter-Metadata"] = "enabled";
  }
  if (isOpenCodeUrl(url))
    headers["x-opencode-session"] = openCodeSessionId();
  return fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal, redirect: "error" });
};
// shared/prompt-image.ts
var import_opentype = __toESM(require_opentype(), 1);
var PROMPT_FONT_URL = new URL("./prompt-font.otf", import.meta.url);
var INSTRUCTIONS = [
  "Follow the instructions in the image.",
  "Please do what the image says.",
  "Can you do the task in this picture?",
  "Answer according to the image.",
  "Here is the task, please complete it.",
  "请按图片中的要求作答。",
  "按图里的说明完成。",
  "帮我完成一下图里的任务",
  "照着图片上的要求做",
  "图里这个帮我做一下，谢谢",
  "請依照圖片中的指示作答。",
  "幫我完成圖片裡的任務",
  "照圖上的要求做",
  "画像の指示に従ってください。",
  "画像の課題をお願いします。",
  "この画像のとおりにやってみて",
  "이미지의 지시에 따라 주세요.",
  "그림에 적힌 과제를 해 주세요.",
  "이미지에 있는 대로 해줘",
  "Suivez les consignes de l’image.",
  "Peux-tu faire ce qui est demandé sur l’image ?",
  "Bitte befolge die Anweisungen im Bild.",
  "Kannst du die Aufgabe im Bild erledigen?",
  "Sigue las instrucciones de la imagen.",
  "¿Puedes hacer lo que pide la imagen?",
  "Siga as instruções da imagem.",
  "Выполни задание с картинки.",
  "Сделай, пожалуйста, то, что написано на изображении.",
  "Segui le istruzioni nell’immagine.",
  "Làm theo yêu cầu trong ảnh."
];
var between = (min, max) => min + Math.random() * (max - min);
var CJK = "⺀-ヿ㐀-鿿豈-﫿＀-￯";
var TOKEN = new RegExp(`\\s+|[${CJK}]|[^\\s${CJK}]+`, "g");
var CLOSING = /^[,.;:!?)\]}、。，．；：！？）」』】〉》”’]/;
function wrap2(font, text, size, max) {
  const lines = [];
  let line = "";
  const place = (token, space) => {
    const next = line ? line + (space ? " " : "") + token : token;
    if (line && font.getAdvanceWidth(next, size) > max) {
      lines.push(line);
      line = "";
      place(token, false);
    } else if (line || font.getAdvanceWidth(token, size) <= max || [...token].length === 1)
      line = next;
    else
      for (const char of token)
        place(char, false);
  };
  for (const paragraph of text.split(/\r\n|\r|\n/)) {
    let space = false;
    for (const [token] of paragraph.matchAll(TOKEN)) {
      if (/^\s/.test(token))
        space = true;
      else if (CLOSING.test(token) && !space && line)
        line += token;
      else {
        place(token, space);
        space = false;
      }
    }
    lines.push(line);
    line = "";
  }
  return lines;
}
function edge(cover, width, ax, ay, bx, by) {
  if (ay === by)
    return;
  const dir = ay < by ? 1 : -1;
  const [x0, y0, x1, y1] = dir > 0 ? [ax, ay, bx, by] : [bx, by, ax, ay];
  const slope = (x1 - x0) / (y1 - y0);
  let x = x0;
  for (let y = Math.floor(y0);y < Math.ceil(y1); y++) {
    const row = y * width;
    const dy = Math.min(y + 1, y1) - Math.max(y, y0);
    const next = x + slope * dy, d = dy * dir;
    const left = Math.min(x, next), right = Math.max(x, next);
    const leftFloor = Math.floor(left), rightCeil = Math.ceil(right);
    if (rightCeil <= leftFloor + 1) {
      const mid = (x + next) / 2 - leftFloor;
      cover[row + leftFloor] += d * (1 - mid);
      cover[row + leftFloor + 1] += d * mid;
    } else {
      const s = 1 / (right - left), leftFraction = left - leftFloor;
      const first = s * (1 - leftFraction) ** 2 / 2, last = s * (right - rightCeil + 1) ** 2 / 2;
      cover[row + leftFloor] += d * first;
      if (rightCeil === leftFloor + 2)
        cover[row + leftFloor + 1] += d * (1 - first - last);
      else {
        const second = s * (1.5 - leftFraction);
        cover[row + leftFloor + 1] += d * (second - first);
        for (let column = leftFloor + 2;column < rightCeil - 1; column++)
          cover[row + column] += d * s;
        cover[row + rightCeil - 1] += d * (1 - second - (rightCeil - leftFloor - 3) * s - last);
      }
      cover[row + rightCeil] += d * last;
    }
    x = next;
  }
}
function drawLine(cover, width, font, text, x0, baseline, size) {
  let x = 0, y = 0, startX = 0, startY = 0;
  const lineTo = (toX, toY) => {
    edge(cover, width, x, y, toX, toY);
    x = toX;
    y = toY;
  };
  for (const command of font.getPath(text, x0, baseline, size).commands) {
    if (command.type === "M") {
      lineTo(startX, startY);
      x = startX = command.x;
      y = startY = command.y;
    } else if (command.type === "L")
      lineTo(command.x, command.y);
    else if (command.type === "Z")
      lineTo(startX, startY);
    else {
      const [x1, y1, x2, y2] = command.type === "C" ? [command.x1, command.y1, command.x2, command.y2] : [x + 2 / 3 * (command.x1 - x), y + 2 / 3 * (command.y1 - y), command.x + 2 / 3 * (command.x1 - command.x), command.y + 2 / 3 * (command.y1 - command.y)];
      const bend = Math.max(Math.hypot(x - 2 * x1 + x2, y - 2 * y1 + y2), Math.hypot(x1 - 2 * x2 + command.x, y1 - 2 * y2 + command.y));
      const segments = Math.max(1, Math.ceil(Math.sqrt(bend * 8)));
      const fromX = x, fromY = y;
      for (let step = 1;step <= segments; step++) {
        const t = step / segments, u = 1 - t;
        lineTo(u ** 3 * fromX + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * command.x, u ** 3 * fromY + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * command.y);
      }
    }
  }
  lineTo(startX, startY);
}
var CRC_TABLE = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0;bit < 8; bit++)
    value = value & 1 ? 3988292384 ^ value >>> 1 : value >>> 1;
  return value;
});
function pngChunk(type, data) {
  const chunk = new Uint8Array(data.length + 12), view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set([...type].map((char) => char.charCodeAt(0)), 4);
  chunk.set(data, 8);
  let crc = ~0;
  for (const byte of chunk.subarray(4, data.length + 8))
    crc = CRC_TABLE[(crc ^ byte) & 255] ^ crc >>> 8;
  view.setUint32(data.length + 8, ~crc);
  return chunk;
}
function promptRenderer(fontBytes) {
  const font = import_opentype.parse(fontBytes);
  return async (prompt) => {
    const missing = [...new Set(prompt)].filter((char) => /\S/.test(char) && !font.charToGlyphIndex(char));
    if (missing.length) {
      throw new Error(`Image mode cannot draw ${missing.slice(0, 8).join(" ")}. Its font covers the characters of the built-in challenges only.`);
    }
    const size = between(22, 28), lineHeight = size * between(1.35, 1.65);
    const width = Math.round(between(720, 1080)), marginX = between(20, 48), marginY = between(20, 48);
    const ink = between(0, 64), paper = between(232, 256);
    const lines = wrap2(font, prompt.trim().replaceAll("’", "'"), size, width - 2 * marginX);
    const height = Math.round(2 * marginY + lines.length * lineHeight);
    const ascent = font.ascender / font.unitsPerEm * size, descent = -font.descender / font.unitsPerEm * size;
    const cover = new Float32Array(width * height + 2);
    lines.forEach((line, index) => drawLine(cover, width, font, line, marginX, marginY + index * lineHeight + (lineHeight - ascent - descent) / 2 + ascent, size));
    const rows = new Uint8Array((width + 1) * height);
    let sum = 0;
    for (let pixel = 0;pixel < width * height; pixel++) {
      sum += cover[pixel];
      rows[pixel + Math.floor(pixel / width) + 1] = paper + (ink - paper) * Math.round(Math.min(1, Math.abs(sum)) * 15) / 15;
    }
    const header = new Uint8Array(13), view = new DataView(header.buffer);
    view.setUint32(0, width);
    view.setUint32(4, height);
    header[8] = 8;
    const compressed = await new Response(new Blob([rows]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer();
    let binary = "";
    for (const part of [
      Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
      pngChunk("IHDR", header),
      pngChunk("IDAT", new Uint8Array(compressed)),
      pngChunk("IEND", new Uint8Array)
    ])
      for (let offset = 0;offset < part.length; offset += 32768)
        binary += String.fromCharCode(...part.subarray(offset, offset + 32768));
    return { png: btoa(binary), text: INSTRUCTIONS[Math.floor(Math.random() * INSTRUCTIONS.length)] };
  };
}
// node_modules/.bun/fzstd@0.1.1/node_modules/fzstd/esm/index.mjs
var ab = ArrayBuffer;
var u8 = Uint8Array;
var u16 = Uint16Array;
var i16 = Int16Array;
var i32 = Int32Array;
var slc = function(v, s, e) {
  if (u8.prototype.slice)
    return u8.prototype.slice.call(v, s, e);
  if (s == null || s < 0)
    s = 0;
  if (e == null || e > v.length)
    e = v.length;
  var n = new u8(e - s);
  n.set(v.subarray(s, e));
  return n;
};
var fill = function(v, n, s, e) {
  if (u8.prototype.fill)
    return u8.prototype.fill.call(v, n, s, e);
  if (s == null || s < 0)
    s = 0;
  if (e == null || e > v.length)
    e = v.length;
  for (;s < e; ++s)
    v[s] = n;
  return v;
};
var cpw = function(v, t, s, e) {
  if (u8.prototype.copyWithin)
    return u8.prototype.copyWithin.call(v, t, s, e);
  if (s == null || s < 0)
    s = 0;
  if (e == null || e > v.length)
    e = v.length;
  while (s < e) {
    v[t++] = v[s++];
  }
};
var ec = [
  "invalid zstd data",
  "window size too large (>2046MB)",
  "invalid block type",
  "FSE accuracy too high",
  "match distance too far back",
  "unexpected EOF"
];
var err = function(ind, msg, nt) {
  var e = new Error(msg || ec[ind]);
  e.code = ind;
  if (Error.captureStackTrace)
    Error.captureStackTrace(e, err);
  if (!nt)
    throw e;
  return e;
};
var rb = function(d, b, n) {
  var i = 0, o = 0;
  for (;i < n; ++i)
    o |= d[b++] << (i << 3);
  return o;
};
var b4 = function(d, b) {
  return (d[b] | d[b + 1] << 8 | d[b + 2] << 16 | d[b + 3] << 24) >>> 0;
};
var rzfh = function(dat, w) {
  var n3 = dat[0] | dat[1] << 8 | dat[2] << 16;
  if (n3 == 3126568 && dat[3] == 253) {
    var flg = dat[4];
    var ss = flg >> 5 & 1, cc = flg >> 2 & 1, df = flg & 3, fcf = flg >> 6;
    if (flg & 8)
      err(0);
    var bt = 6 - ss;
    var db = df == 3 ? 4 : df;
    var di = rb(dat, bt, db);
    bt += db;
    var fsb = fcf ? 1 << fcf : ss;
    var fss = rb(dat, bt, fsb) + (fcf == 1 && 256);
    var ws = fss;
    if (!ss) {
      var wb = 1 << 10 + (dat[5] >> 3);
      ws = wb + (wb >> 3) * (dat[5] & 7);
    }
    if (ws > 2145386496)
      err(1);
    var buf = new u8((w == 1 ? fss || ws : w ? 0 : ws) + 12);
    buf[0] = 1, buf[4] = 4, buf[8] = 8;
    return {
      b: bt + fsb,
      y: 0,
      l: 0,
      d: di,
      w: w && w != 1 ? w : buf.subarray(12),
      e: ws,
      o: new i32(buf.buffer, 0, 3),
      u: fss,
      c: cc,
      m: Math.min(131072, ws)
    };
  } else if ((n3 >> 4 | dat[3] << 20) == 25481893) {
    return b4(dat, 4) + 8;
  }
  err(0);
};
var msb = function(val) {
  var bits = 0;
  for (;1 << bits <= val; ++bits)
    ;
  return bits - 1;
};
var rfse = function(dat, bt, mal) {
  var tpos = (bt << 3) + 4;
  var al = (dat[bt] & 15) + 5;
  if (al > mal)
    err(3);
  var sz = 1 << al;
  var probs = sz, sym = -1, re = -1, i = -1, ht = sz;
  var buf = new ab(512 + (sz << 2));
  var freq = new i16(buf, 0, 256);
  var dstate = new u16(buf, 0, 256);
  var nstate = new u16(buf, 512, sz);
  var bb1 = 512 + (sz << 1);
  var syms = new u8(buf, bb1, sz);
  var nbits = new u8(buf, bb1 + sz);
  while (sym < 255 && probs > 0) {
    var bits = msb(probs + 1);
    var cbt = tpos >> 3;
    var msk = (1 << bits + 1) - 1;
    var val = (dat[cbt] | dat[cbt + 1] << 8 | dat[cbt + 2] << 16) >> (tpos & 7) & msk;
    var msk1fb = (1 << bits) - 1;
    var msv = msk - probs - 1;
    var sval = val & msk1fb;
    if (sval < msv)
      tpos += bits, val = sval;
    else {
      tpos += bits + 1;
      if (val > msk1fb)
        val -= msv;
    }
    freq[++sym] = --val;
    if (val == -1) {
      probs += val;
      syms[--ht] = sym;
    } else
      probs -= val;
    if (!val) {
      do {
        var rbt = tpos >> 3;
        re = (dat[rbt] | dat[rbt + 1] << 8) >> (tpos & 7) & 3;
        tpos += 2;
        sym += re;
      } while (re == 3);
    }
  }
  if (sym > 255 || probs)
    err(0);
  var sympos = 0;
  var sstep = (sz >> 1) + (sz >> 3) + 3;
  var smask = sz - 1;
  for (var s = 0;s <= sym; ++s) {
    var sf = freq[s];
    if (sf < 1) {
      dstate[s] = -sf;
      continue;
    }
    for (i = 0;i < sf; ++i) {
      syms[sympos] = s;
      do {
        sympos = sympos + sstep & smask;
      } while (sympos >= ht);
    }
  }
  if (sympos)
    err(0);
  for (i = 0;i < sz; ++i) {
    var ns = dstate[syms[i]]++;
    var nb = nbits[i] = al - msb(ns);
    nstate[i] = (ns << nb) - sz;
  }
  return [tpos + 7 >> 3, {
    b: al,
    s: syms,
    n: nbits,
    t: nstate
  }];
};
var rhu = function(dat, bt) {
  var i = 0, wc = -1;
  var buf = new u8(292), hb = dat[bt];
  var hw = buf.subarray(0, 256);
  var rc = buf.subarray(256, 268);
  var ri = new u16(buf.buffer, 268);
  if (hb < 128) {
    var _a = rfse(dat, bt + 1, 6), ebt = _a[0], fdt = _a[1];
    bt += hb;
    var epos = ebt << 3;
    var lb = dat[bt];
    if (!lb)
      err(0);
    var st1 = 0, st2 = 0, btr1 = fdt.b, btr2 = btr1;
    var fpos = (++bt << 3) - 8 + msb(lb);
    for (;; ) {
      fpos -= btr1;
      if (fpos < epos)
        break;
      var cbt = fpos >> 3;
      st1 += (dat[cbt] | dat[cbt + 1] << 8) >> (fpos & 7) & (1 << btr1) - 1;
      hw[++wc] = fdt.s[st1];
      fpos -= btr2;
      if (fpos < epos)
        break;
      cbt = fpos >> 3;
      st2 += (dat[cbt] | dat[cbt + 1] << 8) >> (fpos & 7) & (1 << btr2) - 1;
      hw[++wc] = fdt.s[st2];
      btr1 = fdt.n[st1];
      st1 = fdt.t[st1];
      btr2 = fdt.n[st2];
      st2 = fdt.t[st2];
    }
    if (++wc > 255)
      err(0);
  } else {
    wc = hb - 127;
    for (;i < wc; i += 2) {
      var byte = dat[++bt];
      hw[i] = byte >> 4;
      hw[i + 1] = byte & 15;
    }
    ++bt;
  }
  var wes = 0;
  for (i = 0;i < wc; ++i) {
    var wt = hw[i];
    if (wt > 11)
      err(0);
    wes += wt && 1 << wt - 1;
  }
  var mb = msb(wes) + 1;
  var ts = 1 << mb;
  var rem = ts - wes;
  if (rem & rem - 1)
    err(0);
  hw[wc++] = msb(rem) + 1;
  for (i = 0;i < wc; ++i) {
    var wt = hw[i];
    ++rc[hw[i] = wt && mb + 1 - wt];
  }
  var hbuf = new u8(ts << 1);
  var syms = hbuf.subarray(0, ts), nb = hbuf.subarray(ts);
  ri[mb] = 0;
  for (i = mb;i > 0; --i) {
    var pv = ri[i];
    fill(nb, i, pv, ri[i - 1] = pv + rc[i] * (1 << mb - i));
  }
  if (ri[0] != ts)
    err(0);
  for (i = 0;i < wc; ++i) {
    var bits = hw[i];
    if (bits) {
      var code = ri[bits];
      fill(syms, i, code, ri[bits] = code + (1 << mb - bits));
    }
  }
  return [bt, {
    n: nb,
    b: mb,
    s: syms
  }];
};
var dllt = rfse(/* @__PURE__ */ new u8([
  81,
  16,
  99,
  140,
  49,
  198,
  24,
  99,
  12,
  33,
  196,
  24,
  99,
  102,
  102,
  134,
  70,
  146,
  4
]), 0, 6)[1];
var dmlt = rfse(/* @__PURE__ */ new u8([
  33,
  20,
  196,
  24,
  99,
  140,
  33,
  132,
  16,
  66,
  8,
  33,
  132,
  16,
  66,
  8,
  33,
  68,
  68,
  68,
  68,
  68,
  68,
  68,
  68,
  36,
  9
]), 0, 6)[1];
var doct = rfse(/* @__PURE__ */ new u8([
  32,
  132,
  16,
  66,
  102,
  70,
  68,
  68,
  68,
  68,
  36,
  73,
  2
]), 0, 5)[1];
var b2bl = function(b, s) {
  var len = b.length, bl = new i32(len);
  for (var i = 0;i < len; ++i) {
    bl[i] = s;
    s += 1 << b[i];
  }
  return bl;
};
var llb = /* @__PURE__ */ new u8((/* @__PURE__ */ new i32([
  0,
  0,
  0,
  0,
  16843009,
  50528770,
  134678020,
  202050057,
  269422093
])).buffer, 0, 36);
var llbl = /* @__PURE__ */ b2bl(llb, 0);
var mlb = /* @__PURE__ */ new u8((/* @__PURE__ */ new i32([
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  16843009,
  50528770,
  117769220,
  185207048,
  252579084,
  16
])).buffer, 0, 53);
var mlbl = /* @__PURE__ */ b2bl(mlb, 3);
var dhu = function(dat, out, hu) {
  var len = dat.length, ss = out.length, lb = dat[len - 1], msk = (1 << hu.b) - 1, eb = -hu.b;
  if (!lb)
    err(0);
  var st = 0, btr = hu.b, pos = (len << 3) - 8 + msb(lb) - btr, i = -1;
  for (;pos > eb && i < ss; ) {
    var cbt = pos >> 3;
    var val = (dat[cbt] | dat[cbt + 1] << 8 | dat[cbt + 2] << 16) >> (pos & 7);
    st = (st << btr | val) & msk;
    out[++i] = hu.s[st];
    pos -= btr = hu.n[st];
  }
  if (pos != eb || i + 1 != ss)
    err(0);
};
var dhu4 = function(dat, out, hu) {
  var bt = 6;
  var ss = out.length, sz1 = ss + 3 >> 2, sz2 = sz1 << 1, sz3 = sz1 + sz2;
  dhu(dat.subarray(bt, bt += dat[0] | dat[1] << 8), out.subarray(0, sz1), hu);
  dhu(dat.subarray(bt, bt += dat[2] | dat[3] << 8), out.subarray(sz1, sz2), hu);
  dhu(dat.subarray(bt, bt += dat[4] | dat[5] << 8), out.subarray(sz2, sz3), hu);
  dhu(dat.subarray(bt), out.subarray(sz3), hu);
};
var rzb = function(dat, st, out) {
  var _a;
  var bt = st.b;
  var b0 = dat[bt], btype = b0 >> 1 & 3;
  st.l = b0 & 1;
  var sz = b0 >> 3 | dat[bt + 1] << 5 | dat[bt + 2] << 13;
  var ebt = (bt += 3) + sz;
  if (btype == 1) {
    if (bt >= dat.length)
      return;
    st.b = bt + 1;
    if (out) {
      fill(out, dat[bt], st.y, st.y += sz);
      return out;
    }
    return fill(new u8(sz), dat[bt]);
  }
  if (ebt > dat.length)
    return;
  if (btype == 0) {
    st.b = ebt;
    if (out) {
      out.set(dat.subarray(bt, ebt), st.y);
      st.y += sz;
      return out;
    }
    return slc(dat, bt, ebt);
  }
  if (btype == 2) {
    var b3 = dat[bt], lbt = b3 & 3, sf = b3 >> 2 & 3;
    var lss = b3 >> 4, lcs = 0, s4 = 0;
    if (lbt < 2) {
      if (sf & 1)
        lss |= dat[++bt] << 4 | (sf & 2 && dat[++bt] << 12);
      else
        lss = b3 >> 3;
    } else {
      s4 = sf;
      if (sf < 2)
        lss |= (dat[++bt] & 63) << 4, lcs = dat[bt] >> 6 | dat[++bt] << 2;
      else if (sf == 2)
        lss |= dat[++bt] << 4 | (dat[++bt] & 3) << 12, lcs = dat[bt] >> 2 | dat[++bt] << 6;
      else
        lss |= dat[++bt] << 4 | (dat[++bt] & 63) << 12, lcs = dat[bt] >> 6 | dat[++bt] << 2 | dat[++bt] << 10;
    }
    ++bt;
    var buf = out ? out.subarray(st.y, st.y + st.m) : new u8(st.m);
    var spl = buf.length - lss;
    if (lbt == 0)
      buf.set(dat.subarray(bt, bt += lss), spl);
    else if (lbt == 1)
      fill(buf, dat[bt++], spl);
    else {
      var hu = st.h;
      if (lbt == 2) {
        var hud = rhu(dat, bt);
        lcs += bt - (bt = hud[0]);
        st.h = hu = hud[1];
      } else if (!hu)
        err(0);
      (s4 ? dhu4 : dhu)(dat.subarray(bt, bt += lcs), buf.subarray(spl), hu);
    }
    var ns = dat[bt++];
    if (ns) {
      if (ns == 255)
        ns = (dat[bt++] | dat[bt++] << 8) + 32512;
      else if (ns > 127)
        ns = ns - 128 << 8 | dat[bt++];
      var scm = dat[bt++];
      if (scm & 3)
        err(0);
      var dts = [dmlt, doct, dllt];
      for (var i = 2;i > -1; --i) {
        var md = scm >> (i << 1) + 2 & 3;
        if (md == 1) {
          var rbuf = new u8([0, 0, dat[bt++]]);
          dts[i] = {
            s: rbuf.subarray(2, 3),
            n: rbuf.subarray(0, 1),
            t: new u16(rbuf.buffer, 0, 1),
            b: 0
          };
        } else if (md == 2) {
          _a = rfse(dat, bt, 9 - (i & 1)), bt = _a[0], dts[i] = _a[1];
        } else if (md == 3) {
          if (!st.t)
            err(0);
          dts[i] = st.t[i];
        }
      }
      var _b = st.t = dts, mlt = _b[0], oct = _b[1], llt = _b[2];
      var lb = dat[ebt - 1];
      if (!lb)
        err(0);
      var spos = (ebt << 3) - 8 + msb(lb) - llt.b, cbt = spos >> 3, oubt = 0;
      var lst = (dat[cbt] | dat[cbt + 1] << 8) >> (spos & 7) & (1 << llt.b) - 1;
      cbt = (spos -= oct.b) >> 3;
      var ost = (dat[cbt] | dat[cbt + 1] << 8) >> (spos & 7) & (1 << oct.b) - 1;
      cbt = (spos -= mlt.b) >> 3;
      var mst = (dat[cbt] | dat[cbt + 1] << 8) >> (spos & 7) & (1 << mlt.b) - 1;
      for (++ns;--ns; ) {
        var llc = llt.s[lst];
        var lbtr = llt.n[lst];
        var mlc = mlt.s[mst];
        var mbtr = mlt.n[mst];
        var ofc = oct.s[ost];
        var obtr = oct.n[ost];
        cbt = (spos -= ofc) >> 3;
        var ofp = 1 << ofc;
        var off = ofp + ((dat[cbt] | dat[cbt + 1] << 8 | dat[cbt + 2] << 16 | dat[cbt + 3] << 24) >>> (spos & 7) & ofp - 1);
        cbt = (spos -= mlb[mlc]) >> 3;
        var ml = mlbl[mlc] + ((dat[cbt] | dat[cbt + 1] << 8 | dat[cbt + 2] << 16) >> (spos & 7) & (1 << mlb[mlc]) - 1);
        cbt = (spos -= llb[llc]) >> 3;
        var ll = llbl[llc] + ((dat[cbt] | dat[cbt + 1] << 8 | dat[cbt + 2] << 16) >> (spos & 7) & (1 << llb[llc]) - 1);
        cbt = (spos -= lbtr) >> 3;
        lst = llt.t[lst] + ((dat[cbt] | dat[cbt + 1] << 8) >> (spos & 7) & (1 << lbtr) - 1);
        cbt = (spos -= mbtr) >> 3;
        mst = mlt.t[mst] + ((dat[cbt] | dat[cbt + 1] << 8) >> (spos & 7) & (1 << mbtr) - 1);
        cbt = (spos -= obtr) >> 3;
        ost = oct.t[ost] + ((dat[cbt] | dat[cbt + 1] << 8) >> (spos & 7) & (1 << obtr) - 1);
        if (off > 3) {
          st.o[2] = st.o[1];
          st.o[1] = st.o[0];
          st.o[0] = off -= 3;
        } else {
          var idx = off - (ll != 0);
          if (idx) {
            off = idx == 3 ? st.o[0] - 1 : st.o[idx];
            if (idx > 1)
              st.o[2] = st.o[1];
            st.o[1] = st.o[0];
            st.o[0] = off;
          } else
            off = st.o[0];
        }
        for (var i = 0;i < ll; ++i) {
          buf[oubt + i] = buf[spl + i];
        }
        oubt += ll, spl += ll;
        var stin = oubt - off;
        if (stin < 0) {
          var len = -stin;
          var bs = st.e + stin;
          if (len > ml)
            len = ml;
          for (var i = 0;i < len; ++i) {
            buf[oubt + i] = st.w[bs + i];
          }
          oubt += len, ml -= len, stin = 0;
        }
        for (var i = 0;i < ml; ++i) {
          buf[oubt + i] = buf[stin + i];
        }
        oubt += ml;
      }
      if (oubt != spl) {
        while (spl < buf.length) {
          buf[oubt++] = buf[spl++];
        }
      } else
        oubt = buf.length;
      if (out)
        st.y += oubt;
      else
        buf = slc(buf, 0, oubt);
    } else if (out) {
      st.y += lss;
      if (spl) {
        for (var i = 0;i < lss; ++i) {
          buf[i] = buf[spl + i];
        }
      }
    } else if (spl)
      buf = slc(buf, spl);
    st.b = ebt;
    return buf;
  }
  err(2);
};
var cct = function(bufs, ol) {
  if (bufs.length == 1)
    return bufs[0];
  var buf = new u8(ol);
  for (var i = 0, b = 0;i < bufs.length; ++i) {
    var chk = bufs[i];
    buf.set(chk, b);
    b += chk.length;
  }
  return buf;
};
function decompress(dat, buf) {
  var bufs = [], nb = +!buf;
  var bt = 0, ol = 0;
  for (;dat.length; ) {
    var st = rzfh(dat, nb || buf);
    if (typeof st == "object") {
      if (nb) {
        buf = null;
        if (st.w.length == st.u) {
          bufs.push(buf = st.w);
          ol += st.u;
        }
      } else {
        bufs.push(buf);
        st.e = 0;
      }
      for (;!st.l; ) {
        var blk = rzb(dat, st, buf);
        if (!blk)
          err(5);
        if (buf)
          st.e = st.y;
        else {
          bufs.push(blk);
          ol += blk.length;
          cpw(st.w, 0, blk.length);
          st.w.set(blk, st.w.length - blk.length);
        }
      }
      bt = st.b + st.c * 4;
    } else
      bt = st;
    dat = dat.subarray(bt);
  }
  return cct(bufs, ol);
}
export {
  acceptedSample,
  analyzeSharedOutputs,
  anomalousSamples,
  assertTokenizerBank,
  decodeDetector,
  decompress,
  directTransport,
  generateChallenges,
  minimumNumbers,
  paletteCells,
  paletteCoordinates,
  parseNumbers,
  probeTokenizer,
  promptRenderer,
  requestEndpoint,
  requestSample,
  requestedNumbers,
  supportsSharedDetector,
  tokenizerReport
};
