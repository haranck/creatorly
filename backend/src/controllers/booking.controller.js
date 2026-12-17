import { SUCCESS_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';
import * as bookingService from '../services/booking.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getPublicBookingInfo = asyncHandler(async (req, res) => {
  const data = await bookingService.getPublicBookingInfo(req.params.username);
  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.BOOKING_INFO_FETCHED));
});

export const getPublicAvailableDates = asyncHandler(async (req, res) => {
  const data = await bookingService.getPublicAvailableDates(req.params.username, req.query);
  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.BOOKING_SLOTS_FETCHED));
});

export const getPublicAvailableSlots = asyncHandler(async (req, res) => {
  const data = await bookingService.getPublicAvailableSlots(req.params.username, req.query);
  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.BOOKING_SLOTS_FETCHED));
});

export const createPublicBooking = asyncHandler(async (req, res) => {
  const data = await bookingService.createPublicBooking(req.params.username, req.body);
  res
    .status(STATUS_CODES.CREATED)
    .json(new ApiResponse(STATUS_CODES.CREATED, data, SUCCESS_MESSAGES.BOOKING_CREATED));
});

export const getCreatorBookings = asyncHandler(async (req, res) => {
  const data = await bookingService.getCreatorBookings(req.auth.creatorId, req.query);
  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.BOOKINGS_FETCHED));
});

export const getCreatorBookingDetails = asyncHandler(async (req, res) => {
  const data = await bookingService.getCreatorBookingById(
    req.auth.creatorId,
    req.params.bookingId
  );
  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.BOOKING_FETCHED));
});

export const acceptBooking = asyncHandler(async (req, res) => {
  const data = await bookingService.acceptCreatorBooking(
    req.auth.creatorId,
    req.params.bookingId
  );
  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.BOOKING_ACCEPTED));
});

export const declineBooking = asyncHandler(async (req, res) => {
  const data = await bookingService.declineCreatorBooking(
    req.auth.creatorId,
    req.params.bookingId,
    req.body
  );
  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.BOOKING_DECLINED));
});

export const completeBooking = asyncHandler(async (req, res) => {
  const data = await bookingService.completeCreatorBooking(
    req.auth.creatorId,
    req.params.bookingId
  );
  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.BOOKING_COMPLETED));
});

export const getAvailability = asyncHandler(async (req, res) => {
  const data = await bookingService.getCreatorAvailability(req.auth.creatorId);
  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.AVAILABILITY_FETCHED));
});

export const updateAvailability = asyncHandler(async (req, res) => {
  const data = await bookingService.updateCreatorAvailability(req.auth.creatorId, req.body);
  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.AVAILABILITY_UPDATED));
});

export const addTimeOff = asyncHandler(async (req, res) => {
  const data = await bookingService.addCreatorTimeOff(req.auth.creatorId, req.body);
  res
    .status(STATUS_CODES.CREATED)
    .json(new ApiResponse(STATUS_CODES.CREATED, data, SUCCESS_MESSAGES.TIME_OFF_ADDED));
});

export const removeTimeOff = asyncHandler(async (req, res) => {
  const data = await bookingService.removeCreatorTimeOff(
    req.auth.creatorId,
    req.params.timeOffId
  );
  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.TIME_OFF_REMOVED));
});
