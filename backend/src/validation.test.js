import { describe, expect, it } from 'vitest';
import { eventInput, ticketCount } from './validation.js';

describe('event input validation', () => {
  it('normalizes valid event data', () => expect(eventInput({ code:' rock-1 ', name:'Rock', venue:'Hall', category:'Concert', startsAt:'2030-01-01T18:00:00Z', ticketPrice:'20', seatsAvailable:100 })).toMatchObject({ code:'ROCK-1', category:'concert', ticketPrice:20 }));
  it('rejects negative seats and invalid prices', () => expect(() => eventInput({ code:'x',name:'n',venue:'v',category:'c',startsAt:'2030-01-01',ticketPrice:-1,seatsAvailable:2 })).toThrow());
});
describe('ticket count validation', () => { it('accepts positive integers',()=>expect(ticketCount(2)).toBe(2)); it('rejects zero, fractions and strings',()=>[0,1.5,'2'].forEach(value=>expect(()=>ticketCount(value)).toThrow())); });
