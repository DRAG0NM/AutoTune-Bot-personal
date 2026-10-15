#ifndef AUTOTUNE_H
#define AUTOTUNE_H
#include <stdint.h>
#include <stddef.h>
#include "PID.h"

#define AT_VERSION "1.1.1"
#define AT_LIVE_MAX_MS 300000u
#define AT_HEARTBEAT_MS 500u
#define AT_FRAME_SIZE 96u
enum { AT_WIRED = 1, AT_BLUETOOTH = 2 };
enum { AT_OK, AT_HEARTBEAT, AT_TILT, AT_SENSOR, AT_TIMING, AT_LINK, AT_KEY, AT_LEASE, AT_LIVE_GUARD };

typedef struct {
    PID_t angle, speed, turn;
    uint32_t tick, lastHeartbeat, sensorTick;
    float measuredAngle, leftSpeed, rightSpeed;
    int16_t leftPWM, rightPWM, differencePWM;
    uint8_t running, owner, fault, ready, uprightSamples;
    uint32_t liveDuration, liveStartTick, liveAppliedTick;
    float liveValue;
    uint8_t liveArmed, liveMaxUpdates, liveUpdates, liveSequence, livePending, liveParameter, liveRejected;
} AT_State;

typedef struct {
    char data[AT_FRAME_SIZE];
    uint32_t lastByte;
    uint16_t length;
    uint8_t active;
} AT_Frame;

void AT_Init(volatile AT_State *s);
void AT_Stop(volatile AT_State *s, uint8_t fault);
void AT_Tick(volatile AT_State *s, uint32_t now);
/* Called inside the angle-control ISR before PID_Update, with Actual refreshed. */
void AT_LiveApply(volatile AT_State *s);
void AT_SensorSample(volatile AT_State *s, float rawAngle, float angle,
                     uint32_t now, int valid);
void AT_RxByte(uint8_t port, uint8_t byte);
void AT_RxError(uint8_t port);
void AT_Command(volatile AT_State *s, uint8_t port, char *body,
                char *reply, size_t capacity);
/* Returns 1 for a complete body; -1 for an invalid/expired frame. */
int AT_Byte(AT_Frame *f, uint8_t byte, uint32_t now);
/* Platform functions: short critical sections and immediate PWM shutdown. */
uint32_t AT_Lock(void);
void AT_Unlock(uint32_t previous);
void AT_MotorsOff(void);
#endif
