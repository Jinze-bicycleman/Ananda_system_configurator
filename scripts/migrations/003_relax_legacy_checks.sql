-- Variant forms now save "CAN bus" and "Yes"/"No"; the legacy checks only allowed the old values.
-- Old values stay valid so nothing existing breaks.
alter table motors drop constraint if exists motors_communication_protocol_check;
alter table motors add constraint motors_communication_protocol_check
  check (communication_protocol is null or communication_protocol in ('UART', 'CAN', 'CAN bus', 'Other'));
alter table motors drop constraint if exists motors_pedal_sensing_check;
alter table motors add constraint motors_pedal_sensing_check
  check (pedal_sensing is null or pedal_sensing in ('Yes', 'No', 'integrated', 'external_required', 'not_required'));
alter table controllers drop constraint if exists controllers_communication_protocol_check;
alter table controllers add constraint controllers_communication_protocol_check
  check (communication_protocol is null or communication_protocol in ('UART', 'CAN', 'CAN bus', 'Other'));
