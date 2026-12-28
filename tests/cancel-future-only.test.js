import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {startTestServer} from './support/app-server.js';

let app;
before(async () => { app = await startTestServer(); });
after(async () => { await app.stop(); });

const formatLocalDate = (offsetDays = 0) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

test('tiêu chí 1: hủy lịch trong tương lai thì được', async () => {
  const tomorrow = formatLocalDate(1);
  const booked = await app.book({
    roomId: 1,
    title: 'Họp ngày mai',
    date: tomorrow,
    startTime: '09:00',
    endTime: '10:00',
  });
  assert.equal(booked.status, 201);

  const target = (await app.listBookings()).find((item) => item.title === 'Họp ngày mai');
  const response = await app.api(`/api/bookings/${target.id}/cancel`, 'PATCH', {scope: 'single'});
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.cancelledIds, [target.id]);

  const updated = (await app.listBookings()).find((item) => item.id === target.id);
  assert.equal(updated.status, 'cancelled');
});

test('tiêu chí 2: hủy lịch đã qua (ngày hôm qua) bị từ chối 409, lịch vẫn Đã đặt', async () => {
  const yesterday = formatLocalDate(-1);
  const booked = await app.book({
    roomId: 1,
    title: 'Họp hôm qua',
    date: yesterday,
    startTime: '09:00',
    endTime: '10:00',
  });
  assert.equal(booked.status, 201);

  const target = (await app.listBookings()).find((item) => item.title === 'Họp hôm qua');
  const response = await app.api(`/api/bookings/${target.id}/cancel`, 'PATCH', {scope: 'single'});
  assert.equal(response.status, 409);

  const unchanged = (await app.listBookings()).find((item) => item.id === target.id);
  assert.equal(unchanged.status, 'booked');
});

test('tiêu chí 2: hủy lịch đã bắt đầu trong hôm nay bị từ chối 409, lịch vẫn Đã đặt', async () => {
  const today = formatLocalDate(0);
  const booked = await app.book({
    roomId: 2,
    title: 'Họp đang diễn ra hôm nay',
    date: today,
    startTime: '00:00',
    endTime: '23:59',
  });
  assert.equal(booked.status, 201);

  const target = (await app.listBookings()).find((item) => item.title === 'Họp đang diễn ra hôm nay');
  const response = await app.api(`/api/bookings/${target.id}/cancel`, 'PATCH', {scope: 'single'});
  assert.equal(response.status, 409);

  const unchanged = (await app.listBookings()).find((item) => item.id === target.id);
  assert.equal(unchanged.status, 'booked');
});

test('tiêu chí 3: hủy các buổi còn lại chỉ hủy những buổi chưa bắt đầu', async () => {
  const startDate = formatLocalDate(-7);
  const booked = await app.book({
    roomId: 3,
    title: 'Chuỗi họp giao ban',
    date: startDate,
    startTime: '00:00',
    endTime: '01:00',
    repeatWeekly: true,
    weeks: 4,
  });
  assert.equal(booked.status, 201);

  const series = (await app.listBookings()).filter((item) => item.title === 'Chuỗi họp giao ban');
  assert.equal(series.length, 4);
  const [pastWeek, startedToday, nextWeek, weekAfterNext] = series;

  const response = await app.api(`/api/bookings/${pastWeek.id}/cancel`, 'PATCH', {scope: 'following'});
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.cancelledIds, [nextWeek.id, weekAfterNext.id]);

  const afterCancel = (await app.listBookings()).filter((item) => item.title === 'Chuỗi họp giao ban');
  const statusById = Object.fromEntries(afterCancel.map((item) => [item.id, item.status]));
  assert.equal(statusById[pastWeek.id], 'booked');
  assert.equal(statusById[startedToday.id], 'booked');
  assert.equal(statusById[nextWeek.id], 'cancelled');
  assert.equal(statusById[weekAfterNext.id], 'cancelled');
});

test('tiêu chí 3: hủy các buổi còn lại khi tất cả buổi đều đã qua bị từ chối 409', async () => {
  const startDate = formatLocalDate(-14);
  const booked = await app.book({
    roomId: 3,
    title: 'Chuỗi họp cũ',
    date: startDate,
    startTime: '07:00',
    endTime: '08:00',
    repeatWeekly: true,
    weeks: 2,
  });
  assert.equal(booked.status, 201);

  const series = (await app.listBookings()).filter((item) => item.title === 'Chuỗi họp cũ');
  assert.equal(series.length, 2);

  const response = await app.api(`/api/bookings/${series[0].id}/cancel`, 'PATCH', {scope: 'following'});
  assert.equal(response.status, 409);

  const afterCancel = (await app.listBookings()).filter((item) => item.title === 'Chuỗi họp cũ');
  assert.ok(afterCancel.every((item) => item.status === 'booked'));
});
